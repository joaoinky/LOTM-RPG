// Integração ponta a ponta no runtime real dos Workers (workerd via Miniflare):
// Worker + Durable Object SQLite + WebSockets reais + JWT + tickets +
// "Supabase" (PostgreSQL/PGlite com as migrações) atrás do outboundService.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { SignJWT } from 'jose';
import { Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ServerMessage } from '../src/shared/protocol';
import { SessionClient, type SocketLike } from '../src/web/realtime/client';
import { until } from './support/memory';
import { createFakeSupabase, seedCampaign, type FakeSupabase } from './support/supabase-fake';

const ROOT = join(__dirname, '..');
mkdirSync(join(ROOT, '.wrangler'), { recursive: true });
const OUT = mkdtempSync(join(ROOT, '.wrangler', 'lotm-test-'));
const JWT_SECRET = 'test-jwt-secret-with-at-least-32-characters!!';
const PORT = 18787;

let sb: FakeSupabase;
let seed: Awaited<ReturnType<typeof seedCampaign>>;
let mf: Miniflare;
let persistDir: string;
const clients: SessionClient[] = [];

function startMiniflare() {
  return new Miniflare({
    modules: true,
    scriptPath: join(OUT, 'index.js'),
    compatibilityDate: '2026-07-01',
    port: PORT,
    durableObjects: { CAMPAIGN_ROOM: { className: 'CampaignRoom', useSQLite: true } },
    durableObjectsPersist: persistDir,
    bindings: {
      ENVIRONMENT: 'test',
      SUPABASE_URL: sb.url,
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      SUPABASE_SECRET_KEY: sb.secretKey,
      SUPABASE_JWT_SECRET: JWT_SECRET,
      CHECKPOINT_EVERY: '5',
    },
    outboundService: async (req) => {
      const r = await sb.fetch(req.url, { method: req.method, headers: Object.fromEntries(req.headers), body: req.method === 'GET' ? undefined : await req.text() });
      return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json' } }) as never;
    },
  });
}

async function token(userId: string, expSec = Math.floor(Date.now() / 1000) + 3600) {
  return new SignJWT({ role: 'authenticated', email: `${userId}@t.dev` })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setIssuer(`${sb.url}/auth/v1`)
    .setAudience('authenticated')
    .setExpirationTime(expSec)
    .sign(new TextEncoder().encode(JWT_SECRET));
}

const base = `http://127.0.0.1:${PORT}`;

async function getTicket(userId: string, campaignId = seed.campaignId) {
  const res = await fetch(`${base}/api/campaigns/${campaignId}/ticket`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await token(userId)}` },
  });
  return { status: res.status, body: (await res.json()) as { ticket?: string; wsPath?: string; error?: string } };
}

type Recorded = SocketLike & { log: ServerMessage[] };

async function openWs(userId: string): Promise<Recorded> {
  const t = await getTicket(userId);
  if (!t.body.ticket) throw new Error(`ticket failed: ${t.status}`);
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}${t.body.wsPath}?ticket=${encodeURIComponent(t.body.ticket)}`) as unknown as Recorded;
  ws.log = [];
  ws.addEventListener?.('message', (e: MessageEvent) => ws.log.push(JSON.parse(String(e.data))));
  return ws;
}

const sockets = new Map<SessionClient, Recorded>();

async function client(userId: string) {
  const c = new SessionClient({
    campaignId: seed.campaignId,
    openSocket: async () => {
      const ws = await openWs(userId);
      sockets.set(c, ws);
      return ws;
    },
    getToken: () => token(userId),
    baseDelayMs: 50,
    maxDelayMs: 500,
  });
  clients.push(c);
  c.start();
  await until(() => c.status === 'live', 10_000, `live ${userId}`);
  return c;
}

beforeAll(async () => {
  const assets = join(OUT, 'assets');
  mkdirSync(assets);
  execFileSync(process.execPath, [
    join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), 'deploy', '--dry-run',
    '--env', 'local', '--assets', assets, '--outdir', OUT,
  ], { cwd: ROOT, stdio: 'pipe' });
  sb = await createFakeSupabase();
  seed = await seedCampaign(sb, 4);
  persistDir = join(OUT, 'state');
  mf = startMiniflare();
  await mf.ready;
}, 120_000);

afterAll(async () => {
  for (const c of clients) c.stop();
  await mf?.dispose();
  rmSync(OUT, { recursive: true, force: true });
});

describe('Worker + Durable Object (workerd)', () => {
  it.each(['manual','prompt','toolkit'])('protege %s inclusive entre campanhas', async (kind) => {
    const other = await sb.createUser(kind+'@example.invalid');
    const [row] = await sb.asUser<{id:string}>(other,
      "insert into campaigns(name,owner_id) values ('Outra',$1) returning id",[other]);
    const url = (id:string)=>base+'/api/campaigns/'+id+'/'+kind;
    const read = async (user:string,c=seed.campaignId)=>fetch(url(c),
      {headers:{authorization:'Bearer '+await token(user)}});
    expect((await fetch(url(seed.campaignId))).status).toBe(401);
    expect((await read(seed.playerIds[0]!)).status).toBe(403);
    expect((await read(seed.masterId,row!.id)).status).toBe(403);
    const res=await read(seed.masterId);
    expect(res.headers.get('cache-control')).toBe('no-store');
    if(kind==='toolkit'){expect((await res.json()).scenes.length).toBeGreaterThanOrEqual(6);return;}
    expect((await res.json()).text).toContain('Conduzir a primeira investigação');
  });

  it('restringe facções ao mestre daquela campanha', async () => {
    const other = await sb.createUser('other-master@example.invalid');
    const [campaign] = await sb.asUser<{id:string}>(other,
      "insert into campaigns(name,owner_id) values ('Outra',$1) returning id",[other]);
    const read = async (id:string,c=seed.campaignId)=>fetch(base+'/api/campaigns/'+c+'/factions',
      {headers:{authorization:'Bearer '+await token(id)}});
    expect((await fetch(base+'/api/campaigns/'+seed.campaignId+'/factions')).status).toBe(401);
    expect((await read(seed.playerIds[0]!)).status).toBe(403);
    expect((await read(seed.masterId,campaign!.id)).status).toBe(403);
    expect((await read(other)).status).toBe(403);
    const res=await read(seed.masterId);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toContainEqual(expect.objectContaining({alias:'Tarot Club'}));
  });

  it('entrega o acervo somente ao mestre ativo da campanha, sem cache', async () => {
    const url = base + '/api/campaigns/' + seed.campaignId + '/artifacts';
    const read = async (id: string) => fetch(url, { headers: {authorization: 'Bearer ' + await token(id)} });
    expect((await fetch(url)).status).toBe(401);
    expect((await read(seed.playerIds[0]!)).status).toBe(403);
    expect((await read(await sb.createUser('visitor@example.invalid'))).status).toBe(403);
    const response = await read(seed.masterId);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toContainEqual(expect.objectContaining({code:'2-049'}));
  });

  it('fornece apenas a configuração pública ao navegador', async () => {
    const response = await fetch(base + '/api/config');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      environment: 'test',
      supabaseUrl: sb.url,
      supabasePublishableKey: 'sb_publishable_test',
    });
  });

  it('rejeita token inválido, não participante e ticket reutilizado', async () => {
    const bad = await fetch(`${base}/api/campaigns/${seed.campaignId}/ticket`, { method: 'POST', headers: { authorization: 'Bearer abc.def.ghi' } });
    expect(bad.status).toBe(401);
    const outsider = await sb.createUser('outsider@t.dev');
    expect((await getTicket(outsider)).status).toBe(403);
    const expired = await fetch(`${base}/api/campaigns/${seed.campaignId}/ticket`, {
      method: 'POST',
      headers: { authorization: `Bearer ${await token(seed.masterId, Math.floor(Date.now() / 1000) - 60)}` },
    });
    expect(expired.status).toBe(401);
    // ticket de uso único
    const t = await getTicket(seed.masterId);
    const url = `ws://127.0.0.1:${PORT}${t.body.wsPath}?ticket=${encodeURIComponent(t.body.ticket!)}`;
    const w1 = new WebSocket(url);
    await new Promise((r) => (w1.onopen = r));
    const w2 = new WebSocket(url);
    const closed = await new Promise<string>((r) => {
      w2.onerror = () => r('error');
      w2.onopen = () => r('open');
    });
    expect(closed).toBe('error');
    w1.close();
    // config pública não expõe segredos
    const cfg = await (await fetch(`${base}/api/config`)).text();
    expect(cfg).not.toContain(sb.secretKey);
    expect(cfg).not.toContain(JWT_SECRET);
  });

  it('cinco clientes simultâneos: sincronizam em tempo real, segredos filtrados e tudo persiste no Supabase', async () => {
    const m = await client(seed.masterId);
    const ps = await Promise.all(seed.playerIds.map((p) => client(p)));
    const all = [m, ...ps];
    const chars: string[] = [];
    for (const p of seed.playerIds) {
      const id = crypto.randomUUID();
      const a = await m.perform({ kind: 'character.create', characterId: id, ownerId: p, name: `PJ-${p.slice(0, 4)}`, pathway: 'Vidente', maxHp: 10, maxSanity: 10 });
      expect(a.status).toBe('applied');
      chars.push(id);
    }
    const SECRET = 'segredo-do-mestre-XYZ';
    const acks = await Promise.all([
      ...ps.flatMap((p, i) => [
        p.perform({ kind: 'character.update', characterId: chars[i]!, changes: { hp: 3 + i } }),
        p.perform({ kind: 'log.add', body: `pista ${i}` }),
      ]),
      m.perform({ kind: 'master.note', body: SECRET }),
      // jogador tentando mexer na ficha de outro
      ps[0]!.perform({ kind: 'character.update', characterId: chars[1]!, changes: { hp: 0 } }),
    ]);
    expect(acks.at(-1)).toMatchObject({ status: 'rejected', code: 'forbidden' });
    const seq = 4 + 8 + 1;
    await until(() => all.every((c) => c.seq === seq), 10_000, 'converge');
    const pub = (c: SessionClient) => JSON.stringify({ ...c.state, masterNotes: [] });
    expect(new Set(all.map(pub)).size).toBe(1);
    for (const p of ps) expect(JSON.stringify(sockets.get(p)!.log)).not.toContain(SECRET);
    expect(JSON.stringify(sockets.get(m)!.log)).toContain(SECRET);
    // alarme do DO grava no Supabase sozinho
    await until(() => m.lastPersistedSeq === seq, 10_000, 'persisted broadcast');
    const rows = await sb.asService(`select seq from public.campaign_events where campaign_id = $1`, [seed.campaignId]);
    expect(rows).toHaveLength(seq);
    const [hp] = await sb.asService<{ hp: number }>(`select hp from public.characters where id = $1`, [chars[2]]);
    expect(hp!.hp).toBe(5);
  });

  it('reinício do runtime (DO) preserva o estado e os clientes reconectam sozinhos', async () => {
    const m = clients[0]!;
    const before = m.seq;
    await mf.dispose(); // processo inteiro cai
    await new Promise((r) => setTimeout(r, 200));
    mf = startMiniflare();
    await mf.ready;
    await until(() => clients.every((c) => c.status === 'live'), 15_000, 'reconnect');
    const ack = await m.perform({ kind: 'log.add', body: 'após reinício' });
    expect(ack).toMatchObject({ status: 'applied', seq: before + 1 });
    await until(() => clients.every((c) => c.seq === before + 1), 10_000);
  });

  it('revogação pelo mestre derruba o jogador imediatamente', async () => {
    const victim = clients[4]!;
    const masterTok = await token(seed.masterId);
    const playerTok = await token(seed.playerIds[0]!);
    const forbidden = await fetch(`${base}/api/campaigns/${seed.campaignId}/members/${seed.playerIds[3]}/revoke`, {
      method: 'POST',
      headers: { authorization: `Bearer ${playerTok}` },
    });
    expect(forbidden.status).toBe(403);
    const ok = await fetch(`${base}/api/campaigns/${seed.campaignId}/members/${seed.playerIds[3]}/revoke`, {
      method: 'POST',
      headers: { authorization: `Bearer ${masterTok}` },
    });
    expect(ok.status).toBe(200);
    await until(() => victim.status === 'revoked', 5000, 'revoked');
    expect((await getTicket(seed.playerIds[3]!)).status).toBe(403);
  });
});
