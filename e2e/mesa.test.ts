import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { preview } from 'vite';
import chromium from '@sparticuz/chromium';
import { chromium as playwright, type Browser, type Page } from 'playwright-core';
import { SignJWT } from 'jose';
import { Miniflare } from 'miniflare';
import { createFakeSupabase, type FakeSupabase } from '../test/support/supabase-fake';

async function previewShot(page:Page, name:string, width=1360, selector?:string) {
  if(!process.env.LOTM_PREVIEW) return;
  await page.setViewportSize({width,height:width<500?844:920});
  await page.evaluate(()=>window.scrollTo(0,0));
  if(selector) await page.locator(selector).first().evaluate(el=>el.scrollIntoView());
  await page.evaluate(async()=>{
    const paint=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    await document.fonts.ready;
    await paint();
    for(const img of document.images) if(img.getClientRects().length) {
      await img.decode();
      if(!img.naturalWidth) throw new Error('Gravura não carregada');
    }
    await paint();
    await paint();
  });
  await page.screenshot({path:resolve(process.env.LOTM_PREVIEW_DIR||'/tmp/lotm-capitulos',name+'.png'),animations:'disabled',maskColor:'#414a50',fullPage:true,mask:[page.locator('.meta code')]});
  await page.setViewportSize({width:320,height:640});
}

const host = '127.0.0.1';
const jwtSecret = randomUUID();

// Só as rotas usadas pela interface. O SDK continua responsável por armazenar a sessão.
// Cada contexto recebe uma única identidade. Todas as consultas do navegador usam RLS.
async function login(browser: Browser, sb: FakeSupabase, name: string) {
  const email = name + '@example.invalid';
  const password = randomUUID();
  const id = randomUUID();
  const token = await new SignJWT({ role: 'authenticated', email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setAudience('authenticated')
    .setIssuer(sb.url + '/auth/v1')
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(jwtSecret));
  const context = await browser.newContext({
    viewport: { width: 320, height: 640 },
    isMobile: true,
    hasTouch: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  context.setDefaultTimeout(8000);
  let failCampaignDetails = name === 'mestre';
  await context.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== sb.url) return route.abort();
    const path = url.pathname;
    const post = req.method() === 'POST';
    if ((path === '/auth/v1/signup' || path === '/auth/v1/token') && post) {
      const body = req.postDataJSON();
      if (body.email !== email || body.password !== password) return route.fulfill({ status: 401 });
      if (path === '/auth/v1/signup') {
        await sb.pg.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)', [
          id,
          email,
          JSON.stringify(body.data),
        ]);
        if (name === 'mestre') return route.fulfill({ json: { id, email, identities: [] } });
      }
      return route.fulfill({
        json: {
          access_token: token,
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: randomUUID(),
          user: { id, email, role: 'authenticated', app_metadata: {}, user_metadata: {} },
        },
      });
    }
    if (!path.startsWith('/rest/v1/')) return route.continue();
    if (req.headers().authorization !== 'Bearer ' + token) return route.fulfill({ status: 401 });
    const query = (sql: string, params: unknown[]) => sb.asUser(id, sql, params);
    const filter = (key: string) => url.searchParams.get(key)?.replace(/^eq\./, '');
    if (path === '/rest/v1/campaigns') {
      if (post) {
        const body = req.postDataJSON();
        const [row] = await query('insert into campaigns(name,owner_id) values ($1,$2) returning id', [
          body.name,
          body.owner_id,
        ]);
        return route.fulfill({ json: row });
      }
      const key = filter('id');
      if (key && failCampaignDetails) {
        return route.fulfill({ status: 503, headers: { 'Retry-After': '0' }, json: { message: 'indisponível' } });
      }
      const rows = key
        ? await query('select name,invite_code from campaigns where id=$1', [key])
        : await query('select id,name,invite_code,owner_id from campaigns order by created_at desc', []);
      return route.fulfill({ json: key ? rows[0] : rows });
    }
    if (path === '/rest/v1/campaign_members') {
      const rows = await query(
        `select m.user_id,m.role,m.revoked_at,json_build_object('display_name',p.display_name) profiles
        from campaign_members m left join profiles p on p.id=m.user_id where m.campaign_id=$1`,
        [filter('campaign_id')],
      );
      return route.fulfill({ json: rows });
    }
    if (path === '/rest/v1/rpc/join_campaign' && post) {
      try {
        const [row] = await query('select join_campaign($1) as id', [req.postDataJSON().p_invite_code]);
        return route.fulfill({ json: row!.id });
      } catch (error) {
        if ((error as Error).message !== 'invalid_invite') throw error;
        return route.fulfill({ status: 400, json: { message: 'invalid_invite', code: 'P0002' } });
      }
    }
    return route.fulfill({ status: 404 });
  });
  const page = await context.newPage();
  await page.goto(sb.url);
  await page.getByRole('button', { name: /Cadastre-se/ }).waitFor();
  if (name === 'mestre') {
    await page.locator('.imprint .seal[aria-hidden="true"]').waitFor();
    expect(await page.locator('.signature').textContent()).toBe('Mesa LOTM');
    const icon = await page.locator('link[rel="icon"]').evaluate(async (link) => {
      const img = new Image(16, 16);
      img.src = (link as HTMLLinkElement).href;
      await img.decode();
      return new URL(img.src).origin === location.origin && img.naturalWidth > 0;
    });
    expect(icon).toBe(true);
    await previewShot(page, 'entrada');
    await help(page, 'Entrada');
  }
  await page.getByRole('button', { name: /Cadastre-se/ }).click();
  await page.getByLabel('Nome de exibição').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByPlaceholder('Senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  if (name === 'mestre') {
    await page.getByText(/Confirme pelo link/).waitFor();
    await page.getByRole('button', { name: /Já tem conta/ }).click();
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  }
  await page.getByPlaceholder('Código de convite').waitFor();
  if(name==='mestre') {await help(page,'Campanhas');await previewShot(page,'campanhas');}
  return {
    page,
    restoreCampaign: () => {
      failCampaignDetails = false;
    },
  };
}

async function section(page:Page,name:string){
  const link=page.getByRole('navigation').getByRole('link',{name,exact:true});
  await link.click();
  await page.locator('h1.page-title').filter({hasText:name}).waitFor();
  expect(await page.locator('.room-content > :visible').count()).toBe(1);
}

async function help(page:Page,name:string){
  await page.getByRole('link',{name:'Guia básico',exact:true}).click();
  await page.locator('.quick h1').filter({hasText:name}).waitFor();
  expect(await page.locator('.quick li svg').count()).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
  await previewShot(page,'guia-'+name,390);
  await page.locator('.quick .primary').click();
  await page.locator('.quick').waitFor({state:'hidden'});
}

async function ensureLayout(page:Page,widths:number[]){
  for(const width of widths){
    await page.setViewportSize({width,height:900});
    const result=await page.evaluate(async()=>{
      await document.fonts.ready;
      const controls=[...document.querySelectorAll<HTMLElement>('button,input:not([type=checkbox],[type=radio]),select,summary,.chapters a')];
      return {width:document.documentElement.scrollWidth,small:controls.filter(el=>el.getClientRects().length&&el.offsetHeight<44).map(el=>el.outerHTML.slice(0,90))};
    });
    expect(result).toEqual({width,small:[]});
  }
}

async function checkTextSpacing(page: Page) {
  const viewport = page.viewportSize();
  const sheet = await page.addStyleTag({
    content: `* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important }
      p { margin-bottom: 2em !important }`,
  });
  try {
    await ensureLayout(page, [320, 768, 1440]);
  } finally {
    await sheet.evaluate((el) => el.remove());
    if (viewport) await page.setViewportSize(viewport);
  }
}

async function send(page: Page, field: string, text: string) {
  const input = page.getByPlaceholder(field);
  await input.fill(text);
  await input.press('Enter');
  await page.getByText(text).waitFor();
}

it('duas sessões compartilham a mesa e recuperam o histórico sem expor notas privadas',()=>runRoom(false));
it('negocia com uma facção e recupera o mural sem revelar os bastidores',()=>runRoom(true));

async function runRoom(factions:boolean) {
  const sb = await createFakeSupabase();
  const workerPort = 18788;
  sb.url = 'http://' + host + ':14173';
  let browser: Browser | undefined;
  let web: Awaited<ReturnType<typeof preview>> | undefined;
  let mf: Miniflare | undefined;
  try {
    const start = () =>
      new Miniflare({
        host,
        port: workerPort,
        modules: true,
        scriptPath: resolve('.wrangler/e2e/index.js'),
        compatibilityDate: '2026-07-01',
        durableObjects: { CAMPAIGN_ROOM: { className: 'CampaignRoom', useSQLite: true } },
        bindings: {
          ENVIRONMENT: 'test',
          SUPABASE_URL: sb.url,
          SUPABASE_PUBLISHABLE_KEY: 'test',
          SUPABASE_SECRET_KEY: sb.secretKey,
          SUPABASE_JWT_SECRET: jwtSecret,
        },
        outboundService: async (req) => {
          if (new URL(req.url).origin !== sb.url) throw new Error('Destino externo bloqueado');
          const res = await sb.fetch(req.url, {
            method: req.method,
            headers: Object.fromEntries(req.headers),
            body: await req.text(),
          });
          return new Response(await res.text(), {
            status: res.status,
            headers: { 'content-type': 'application/json' },
          }) as never;
        },
      });
    mf = start();
    await mf.ready;
    web = await preview({
      configFile: false,
      logLevel: 'silent',
      build: { outDir: 'dist/web' },
      preview: {
        host,
        port: 14173,
        strictPort: true,
        proxy: { '/api': { target: 'http://' + host + ':' + workerPort, ws: true, changeOrigin: true } },
      },
    });
    browser = await playwright.launch({
      executablePath: await chromium.executablePath(),
      args: ['--disable-gpu'],
    });
    const { page: master, restoreCampaign } = await login(browser, sb, 'mestre');
    const { page: player } = await login(browser, sb, 'jogador');
    await master.getByPlaceholder('Nome (ex.').fill('Tingen');
    await master.getByRole('button', { name: /Criar \(/ }).click();
    await master.getByText('ao vivo').waitFor();
    await master
      .getByRole('alert')
      .filter({ hasText: /dados da campanha/ })
      .waitFor({ timeout: 16000 });
    restoreCampaign();
    await previewShot(master,'erro',390);
    await master.getByRole('button', { name: 'Tentar novamente' }).click();
    await master.getByRole('button', { name: 'Copiar convite' }).click();
    await master.getByText('Convite copiado').waitFor();
    const code = await master.evaluate(() => navigator.clipboard.readText());
    expect(code).toBe(await master.locator('code').innerText());
    const secret = 'Segredo ' + randomUUID();
    let leaked = false;
    player.on('websocket', (ws) =>
      ws.on('framereceived', (frame) => {
        if (String(frame.payload).includes(secret)) leaked = true;
      }),
    );
    await master.getByText(/Copie o convite/).waitFor();
    const invite = player.getByLabel('Código de convite');
    await invite.fill('incorreto');
    await invite.press('Enter');
    await player
      .getByRole('alert')
      .filter({ hasText: /Código inválido/ })
      .waitFor();
    await invite.fill('  ' + code.toUpperCase() + '  ');
    await player.getByRole('button', { name: 'Entrar', exact: true }).click();
    await player.getByText('ao vivo').waitFor();
    expect(player.url()).toBe(master.url());
    for (const page of [master, player]) {
      await page.getByRole('link', { name: 'Voltar às campanhas' }).waitFor();
      expect(await page.locator('.pill[role="status"]').textContent()).toContain('ao vivo');
    }
    const roomUrl=player.url().replace(/\/cena$/,'');
    await help(player,'Cena');
    await player.goto(roomUrl+'/acervo/guia/prompt');
    await player.reload();
    await player.locator('.quick h1').filter({hasText:'Cena'}).waitFor();
    await player.waitForURL('**/cena/guia');
    expect(await player.locator('.reference,.quick aside').count()).toBe(0);
    await player.locator('.quick .primary').click();
    await master.locator('.help-link').click();
    await master.getByRole('link',{name:'Manual do mestre'}).click();
    await master.getByLabel('Capítulo').waitFor();
    await master.getByLabel('Capítulo').selectOption({label:'A poção e a escolha'});
    await master.locator('.reference .prose h3').filter({hasText:'Ao beber a próxima poção'}).waitFor();
    await checkTextSpacing(master);
    await master.getByLabel('Capítulo').selectOption({label:'Formação e compromissos'});
    await master.getByText(/perícia reconstrói/i).waitFor();
    await master.locator('.quick .return').click();
    await master.getByRole('link',{name:'Prompt portátil'}).click();
    await master.getByRole('button',{name:'Copiar prompt'}).click();
    const copied=await master.evaluate(()=>navigator.clipboard.readText());
    expect(copied).toBe(await master.getByLabel('Texto do prompt').inputValue());
    expect(copied).toContain('Conduzir a primeira investigação');
    expect(copied).not.toContain(code);
    expect(copied).toContain('roteiro privado');
    expect(copied).toContain('Formação humana');
    expect(copied).toContain('Atributos e graus');
    expect(copied).toContain('Copiloto da oficina');
    expect(copied).toContain('Backup e controle');
    await master.locator('.quick .return').click();
    await master.locator('.quick .primary').click();
    await player.getByText(/O mestre vai criar/).waitFor();
    await master.getByText(/Escolha o jogador no painel/).waitFor();
    if (factions) {
      for (const file of readdirSync('dist/web/assets')) {
        if (file.endsWith('.js')) {
          const bundle=readFileSync(resolve('dist/web/assets',file),'utf8');
          expect(bundle.includes('Viaduto do gás')||bundle.includes('Conduzir a primeira investigação')||bundle.includes('Falcões Noturnos')||bundle.includes('Twilight Hermit Order')).toBe(false);
        }
      }
      const click=(page:Page,name:string)=>page.getByRole('button',{name,exact:true}).click();
      await section(master,'Facções');
      await help(master,'Facções');
      await click(master,'Conduzir facções');
      await click(master,'Consultar facções do Livro 1');
      const model=master.getByLabel('Modelo de facção');
      await model.waitFor();
      expect(await model.innerText()).not.toContain('Tarô');
      await model.selectOption({label:'Falcões Noturnos'});
      await master.getByLabel('Movimento privado').fill('Guardar o bilhete');
      await master.getByLabel('Motivo da reação').fill(secret);
      await click(master,'Ativar em segredo');
      const select=master.getByLabel('Facção em cena');
      await select.locator('option').filter({hasText:'Falcões'}).waitFor({state:'attached'});
      await select.selectOption({index:1});
      await master.getByLabel('Pressão da facção').selectOption('3');
      await master.getByLabel('Movimento privado').fill('Pedir perícia');
      await master.getByLabel('Motivo da reação').fill('A fita diverge');
      await click(master,'Registrar reação');
      await select.locator('option').filter({hasText:'3/4'}).waitFor({state:'attached'});
      await select.selectOption({index:1});
      await master.getByLabel('Organização conhecida').fill('Arquivo local');
      await master.getByLabel('Contato público').fill('Escrivã');
      await master.getByLabel('Tipo de comunicado').selectOption('Oferta');
      await master.getByLabel('Texto para o grupo').fill('Perícia independente');
      await master.getByLabel('Custo do favor').fill('Ceder o original');
      await click(master,'Publicar no mural');
      await section(player,'Facções');
      await player.getByText(/Ceder o original/).waitFor();
      await previewShot(player,'oferta',390);
      await player.getByLabel('Aceitar, recusar ou negociar?').fill('Entregar uma cópia');
      await click(player,'Propor ao grupo');
      await master.getByText(/Entregar uma cópia/).waitFor();
      await master.getByLabel('Consequência pública').fill('Visitem a oficina');
      await click(master,'Encerrar e publicar');
      await player.getByText(/Visitem a oficina/).waitFor();
      await player.reload();
      await player.getByText(/Visitem a oficina/).waitFor();
      expect(await player.content()).not.toContain('Falcões Noturnos');
      expect(await player.content()).not.toContain(secret);
      expect(await player.getByLabel('Aceitar, recusar ou negociar?').count()).toBe(0);
      expect(leaked).toBe(false);
      await master.getByLabel('Organização conhecida').fill('Imprensa');
      await master.getByLabel('Contato público').fill('Editor');
      await master.getByLabel('Tipo de comunicado').selectOption('Oferta');
      await master.getByLabel('Texto para o grupo').fill('Abrir o arquivo');
      await master.getByLabel('Custo do favor').fill('Guardar as cartas');
      await click(master,'Publicar no mural');
      await player.getByLabel('Aceitar, recusar ou negociar?').fill('Aceitamos até amanhã');
      await click(player,'Propor ao grupo');
      await master.getByText('Firmar compromisso entre sessões').click();
      await master.getByLabel('Termos combinados').fill('Guardar correspondência');
      await master.getByLabel('Se o grupo não cumprir').fill('Editor retira o acesso');
      await click(master,'Firmar acordo público');
      await player.getByText(/Editor retira/).waitFor();
      master.on('dialog',d=>void d.accept());
      await section(master,'Dossiê');
      await click(master,'Ritmo da mesa');
      await click(master,'Iniciar sessão 2');
      await master.getByText(/Dossiê · sessão 2/).waitFor();
      await player.reload();
      await player.getByRole('heading',{name:'Cobrança em aberto'}).waitFor();
      await section(master,'Facções');
      await master.getByLabel('Resultado do acordo').fill('Arquivo liberado');
      await click(master,'Concluir compromisso');
      await player.getByText('Arquivo liberado').waitFor();
      for(const page of [master,player]) expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
      return;
    }
    const ownerLabel = 'Quem controla a ficha?';
    await master
      .getByLabel(ownerLabel)
      .locator('option')
      .filter({ hasText: /^jogador$/ })
      .waitFor({ state: 'attached' });
    await section(master,'Fatos');await section(player,'Fatos');
    await send(master, 'Nova pista', 'A aprendiz não voltou para casa.');
    await player.getByText('A aprendiz não voltou para casa.').waitFor();
    await section(master,'Painel do mestre');
    await master.getByRole('button',{name:'Notas secretas',exact:true}).click();
    await send(master, 'Segredo da trama', secret);
    await player.getByText(/Jogador · evento #2/).waitFor();
    await send(player, 'Nova pista', 'Há duas marcas de tinta no bilhete.');
    await section(master,'Fatos');
    await master.getByText('Há duas marcas de tinta no bilhete.').waitFor();
    await master.getByText(/evento #3 · tudo salvo/).waitFor();
    const rows = await sb.asService('select payload from campaign_events order by seq');
    expect(rows).toHaveLength(3);
    expect(JSON.stringify(rows[2])).toContain('Há duas marcas de tinta no bilhete.');
    // Um novo runtime sem estado de DO deve reconstruir a sala a partir do PostgreSQL.
    await mf.dispose();
    await player.getByText('reconectando…', { exact: true }).waitFor();
    expect(await player.getByLabel('Nova pista ou anotação pública').isDisabled()).toBe(true);
    await previewShot(player,'reconexao',390);
    mf = start();
    await mf.ready;
    await player.getByText('ao vivo').waitFor();
    await master.getByText('ao vivo').waitFor();
    await send(master, 'Nova pista', 'A oficina ainda está iluminada.');
    await player.getByText('A oficina ainda está iluminada.').waitFor();
    await master.getByText(/evento #4 · tudo salvo/).waitFor();
    await previewShot(player,'fatos',1440);
    await player.reload();
    await player.getByText('ao vivo').waitFor();
    await player.getByText('A aprendiz não voltou para casa.').waitFor();
    await player.getByText('Há duas marcas de tinta no bilhete.').waitFor();
    expect(await player.getByText(secret).count()).toBe(0);
    await player.getByText('A oficina ainda está iluminada.').waitFor();
    await master.reload();
    await section(master,'Painel do mestre');
    await master.getByRole('button',{name:'Notas secretas',exact:true}).click();
    await master.getByText(secret).waitFor();
    await section(master,'Dossiê');await section(player,'Dossiê');
    expect(leaked).toBe(false);
    master.on('dialog', (dialog) => void dialog.accept());
    const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
    const clue = 'O relógio saltou das 00h12 para as 00h14. A tinta do segundo carimbo ainda está fresca.';
    await press(master,'Pistas privadas');
    await master.getByLabel('Título da pista').fill('Bilhete');
    await master.getByLabel('Origem').fill('Estação');
    await master.getByLabel('Texto da pista').fill(clue);
    await help(master,'Dossiê');
    expect(await master.getByLabel('Texto da pista').inputValue()).toBe(clue);
    await press(master, 'Guardar pista privada');
    await player.getByText(/evento #5/).waitFor();
    await player.reload();
    await player.getByText('ao vivo').waitFor();
    expect(await player.content()).not.toContain(clue);
    expect(await player.getByText(clue).count()).toBe(0);
    await press(master, 'Revelar ao grupo');
    await player.getByText(clue).waitFor();
    await player.getByLabel('O que pode explicar').fill('E se a estação inteira perdeu um minuto?');
    await press(player, 'Propor hipótese');
    await press(master,'Grupo');
    await master.getByText('E se a estação inteira perdeu um minuto?').waitFor();
    await press(master,'Ritmo da mesa');
    await master.getByLabel('O que acontece ao completar').fill('O turno fecha');
    await master.getByLabel('Pressão de 0').fill('2');
    await press(master, 'Atualizar pressão');
    await player.getByText(/O turno fecha · 2/).waitFor();
    expect(await player.locator('.instrument progress').getAttribute('aria-label')).toBe('Pressão');
    const owner = master.getByLabel(ownerLabel);
    await section(master,'Painel do mestre');
    await press(master,'Personagem');
    await master.getByLabel('Caminho inicial').selectOption('Vidente');
    await master.getByLabel('Atributos iniciais').selectOption('custom');
    await press(master,'Equilibrar em 2');
    expect(await master.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
    await master.getByPlaceholder('Nome', { exact: true }).fill('Elias Morel');
    const create = master.getByRole('button', { name: 'Criar ficha' });
    expect(await create.isDisabled()).toBe(true);
    await owner.selectOption({ label: 'jogador' });
    await create.click();
    await section(player,'Fichas');
    await player.getByText('Elias Morel').waitFor();
    await player.locator('.attrs').getByText('Corpo 2').waitFor();
    await player.evaluate(()=>document.fonts.ready.then(()=>true));
    const figures = await player.locator('.attrs b').first().evaluate((el) => {
      const span = document.createElement('span');
      span.style.display = 'inline-block';
      el.appendChild(span);
      const advances = Array.from('0123456789', (digit) => {
        span.textContent = digit;
        return span.getBoundingClientRect().width;
      });
      span.remove();
      return new Set(advances).size;
    });
    expect(figures).toBe(1);
    const sanity=player.locator('.stat > span').filter({hasText:'Sanidade'});
    expect(await sanity.evaluate(el=>el.clientHeight<=Math.ceil(parseFloat(getComputedStyle(el).lineHeight))&&el.scrollWidth<=el.clientWidth)).toBe(true);
    const chapterTops=await player.locator('.chapters a').evaluateAll(links=>links.map(link=>link.getBoundingClientRect().top));
    expect(new Set(chapterTops).size).toBe(1);
    await player.getByText(/Esta é sua ficha/).waitFor();
    expect(await player.getByText('Palhaço · Sequência 8').count()).toBe(0);
    await help(player,'Fichas');
    await previewShot(player,'ficha');
    await player.getByRole('link',{name:'Dossiê',exact:true}).focus();
    await player.keyboard.press('Enter');
    await player.locator('h1.page-title:focus').filter({hasText:'Dossiê'}).waitFor();
    await previewShot(player,'dossie');
    await section(player,'Cena');
    await previewShot(player,'mesa');
    await previewShot(player,'celular',390);
    await section(master,'Dossiê');
    await previewShot(master,'mestre');
    await section(master,'Cena');
    await previewShot(master,'cena-mestre');
    await section(master,'Dossiê');
    for (const page of [master,player]) {
      for (const width of [320,390,768,1024,1360]) {
        await page.setViewportSize({width,height:844});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      }
      await page.setViewportSize({width:320,height:640});
    }
    await section(master,'Fichas');await section(player,'Fichas');
    await player.getByLabel('Novo item').fill('Caderno');
    await player.getByRole('button', { name: 'Adicionar' }).click();
    await master.getByText(/Caderno ×1/).waitFor();
    await player.getByText(/Caderno ×1/).waitFor();
    for (const session of [1, 2, 3]) {
      await section(master,'Dossiê');await section(player,'Dossiê');
      if (session > 1) await press(master, 'Iniciar sessão ' + session);
      await player.getByText('Dossiê · sessão ' + session).waitFor();
      await section(master,'Fichas');await section(player,'Fichas');
      await press(player,'Atuação e avanço');await press(master,'Atuação e avanço');
      await player.getByLabel('Situação inédita').fill(['Guarita', 'Oficina', 'Saguão'][session - 1]!);
      await player
        .getByLabel('O que fiz e o que mudou')
        .fill(['Comparei o bilhete', 'Ouvi a fita', 'Testei o relógio'][session - 1]!);
      await player.getByLabel('Que princípio').fill('Confirmar a leitura por outra via');
      await press(player, 'Registrar atuação');
      await master.getByLabel('Como essa escolha').fill('Evidência independente ' + session);
      await press(master, 'Confirmar marca');
      await player.getByText('Digestão da 9 · ' + session + '/3').waitFor();
    }
    await press(master,'Inventário');
    await master.getByLabel('Novo item').fill('Lote da oficina');
    await master.getByLabel('Raridade').selectOption('rare');
    await press(master, 'Adicionar');
    await press(master,'Atuação e avanço');
    await master.getByLabel('Fonte da fórmula').fill('Arquivo conferido');
    await master.getByLabel('Lote de componentes').selectOption({ label: 'Lote da oficina ×1' });
    await press(master, 'Verificar preparo');
    await press(master, 'Consumir lote e avançar para 8');
    const checkPowers = async () => {
      await player.getByText('ao vivo').waitFor();
      await press(player,'Atuação e avanço');
      const card = player.locator('.char');
      await card.getByRole('heading', { name: 'Palhaço · Sequência 8' }).waitFor({ state: 'visible' });
      await card.getByText(/Descreva como você recupera o equilíbrio/).waitFor({ state: 'visible' });
      await card.getByText(/Escolha um vestígio/).waitFor({ state: 'visible' });
      expect(await card.getByText(/Telepatista|Poeta da Meia-Noite/).count()).toBe(0);
    };
    await checkPowers();
    await master.getByText(/evento #21 · tudo salvo/).waitFor();
    await player.reload();
    await checkPowers();
    await section(player,'Dossiê');
    await player.getByText(clue).waitFor();
    await player.getByText('E se a estação inteira perdeu um minuto?').waitFor();
    await section(player,'Fichas');
    await player.getByText(/Marca confirmada · Evidência independente 3/).waitFor();
    expect(
      await player
        .locator('.inv')
        .getByText(/Lote da oficina/)
        .count(),
    ).toBe(0);
    expect(leaked).toBe(false);
    await press(player,'Inventário');
    const archive = master.locator('.archive');
    expect(await player.locator('.archive').count()).toBe(0);
    expect(await archive.getByLabel('Buscar no acervo').count()).toBe(0);
    const before = await player.locator('.inv li').count();
    await section(master,'Acervo');
    await previewShot(master,'acervo',1440);
    await help(master,'Acervo');
    await press(master, 'Abrir acervo com spoilers');
    const search = archive.getByLabel('Buscar no acervo');
    const select = archive.getByLabel(/Registro do acervo/);
    await previewShot(master,'catalogo',1440);
    await search.fill('3-0271');
    await select.selectOption({ index: 1 });
    await archive.getByText(/Também grafado 3-0271/).waitFor();
    await search.fill('2-125');
    await select.selectOption({ index: 1 });
    expect(await archive.getByText('Atribuir exemplar').count()).toBe(0);
    await search.fill('Antigonus Family Puppet');
    await archive.getByLabel('Grau do acervo').selectOption('2');
    await archive.getByLabel('Fonte do registro').selectOption('index');
    await select.selectOption({ label: '2-049 · Marionete da Família Antigonus' });
    expect(await player.locator('.inv li').count()).toBe(before);
    expect(await archive.getByLabel('Nome público').inputValue()).toBe('');
    await archive.getByLabel('Destino do exemplar').selectOption({ label: 'Elias Morel' });
    await archive.getByLabel('Nome público').fill('Peça da estação');
    await press(master, 'Copiar poder para o cartão');
    await archive.getByLabel('Preço ou limite no cartão público').fill('Todos precisam manter distância');
    await archive.getByLabel('Contenção no cartão público').fill('Escolta combinada');
    await press(master, 'Atribuir exemplar');
    await archive.getByText(/Exemplar atribuído/).waitFor();
    await player
      .locator('.inv')
      .getByText(/Escolta combinada/)
      .waitFor();
    await master.getByText(/evento #22 · tudo salvo/).waitFor();
    await player.reload();
    await player.getByText('ao vivo').waitFor();
    const inventory = await player.locator('.inv').innerText();
    expect(inventory).toContain('Peça da estação');
    expect(inventory).toContain('Retarda pensamento');
    expect(inventory).toContain('Todos precisam manter distância');
    expect(inventory).toContain('Escolta combinada');
    expect(inventory).not.toContain('Marionete da Família Antigonus');
    const persisted = JSON.stringify(await sb.asService('select payload from campaign_events where seq=22'));
    expect(persisted).toContain('Escolta combinada');
    for (const hidden of ['lotm-antigonus', 'Antigonus Family Puppet', 'Os próprios guardas', 'wiki.gg', 'duplas'])
      expect(persisted).not.toContain(hidden);
    await press(master, 'Fechar acervo');
    await section(master,'Fichas');await press(master,'Inventário');
    await master.getByLabel('Novo item').fill('Lanterna da lacuna');
    await master.getByLabel('Raridade').selectOption('artifact');
    await master.getByLabel('Efeito do artefato').fill('Mostra pegadas');
    await master.getByLabel('Preço conhecido').fill('Esquecer um minuto');
    await master.getByLabel('Como conter').fill('Guardar na caixa opaca');
    await press(master, 'Adicionar');
    await player.getByText(/Guardar na caixa opaca/).waitFor();
    await player.reload();
    await player.getByText(/Esquecer um minuto/).waitFor();
    expect(await player.getByLabel('Preço conhecido').count()).toBe(0);
    for (const page of [master, player]) {
      const layout = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        unlabeled: [...document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select')].filter(
          (el) => !el.labels?.length && !el.hasAttribute('aria-label'),
        ).length,
        small: [...document.querySelectorAll('button')].filter((el) => el.getClientRects().length && el.getBoundingClientRect().height < 44).length,
      }));
      expect(layout).toEqual({ width: 320, unlabeled: 0, small: 0 });
    }
    await section(master,'Painel do mestre');
    await press(master,'Backup e controle');
    const [download]=await Promise.all([master.waitForEvent('download'),press(master,'Baixar backup privado')]);
    const file=await download.path();
    expect(readFileSync(file!,'utf8')).not.toContain(code);
    expect(await player.getByText('Baixar backup privado').count()).toBe(0);
    await master.goto(sb.url+'/#/');
    await master.getByLabel('Nome da campanha').fill('Arquivo restaurado');
    await master.getByRole('button',{name:/Criar \(/}).click();
    await master.getByText('ao vivo').waitFor();
    await section(master,'Painel do mestre');
    await press(master,'Backup e controle');
    const chooser=master.getByLabel('Arquivo de backup');
    const load=(buffer:Buffer)=>chooser.setInputFiles({name:'mesa.json',mimeType:'application/json',buffer});
    await load(Buffer.alloc(1048577));
    await master.getByText(/Limite de restauração/).waitFor();
    await load(Buffer.from('{"format":"incompatível"}'));
    await master.getByText(/Backup inválido/).waitFor();
    const source=JSON.parse(readFileSync(file!,'utf8'));
    // Preenche o arquivo exportado com notas sintéticas UTF-8 até a fronteira exata.
    const notes=source.state.masterNotes;
    source.state.seq=200;
    for(let i=0;i<140;i++) notes.push({id:randomUUID(),seq:40+i,characterId:null,body:'arquivo privado '});
    let spare=1048576-Buffer.byteLength(JSON.stringify(source));
    for(const n of notes.slice(-140)){
      const bytes=Math.min(spare,7900);
      n.body+='á'.repeat(Math.floor(bytes/2))+'x'.repeat(bytes%2);
      spare-=bytes;
    }
    const full=Buffer.from(JSON.stringify(source));
    expect(full.length).toBe(1048576);
    await load(full);
    await press(master,'Restaurar nesta campanha vazia');
    await master.getByText(/evento #1 · tudo salvo/).waitFor();
    const [again]=await Promise.all([master.waitForEvent('download'),press(master,'Baixar backup privado')]);
    const restored=JSON.parse(readFileSync((await again.path())!,'utf8'));
    expect(restored.state.masterNotes.map((n:{body:string})=>n.body)).toEqual(notes.map((n:{body:string})=>n.body));
    expect(Buffer.byteLength(JSON.stringify(restored))).toBeLessThanOrEqual(1048576);
    await master.reload();
    await master.getByText('ao vivo').waitFor();
    await section(master,'Fichas');
    await master.getByText(/Esquecer um minuto/).waitFor();
    await section(master,'Cena');
    const restoredCode=await master.locator('.meta code').innerText();
    expect(restoredCode).not.toBe(code);
    await player.goto(sb.url+'/#/');
    await player.getByLabel('Código de convite').fill(restoredCode);
    await press(player,'Entrar');
    await player.getByText('ao vivo').waitFor();
    await player.getByText(/O mestre vai criar/).waitFor();
    await section(player,'Fichas');
    await player.getByText(/Esquecer um minuto/).waitFor();
    expect(await player.getByLabel('Novo item').count()).toBe(0);
    await section(master,'Painel do mestre');
    await press(master,'Notas secretas');
    await master.getByText(secret).waitFor();
    await press(master,'Backup e controle');
    await master.getByLabel('Controle de Elias Morel').selectOption({label:'jogador'});
    await player.getByLabel('Novo item').waitFor();
    await master.getByText(/evento #2 · tudo salvo/).waitFor();
    await mf.dispose();
    await player.getByText('reconectando…',{exact:true}).waitFor();
    mf=start();
    await mf.ready;
    await player.getByText('ao vivo').waitFor();
    await player.reload();
    await player.getByLabel('Novo item').waitFor();
    await player.getByText(/Esquecer um minuto/).waitFor();
    expect(await player.content()).not.toContain(secret);
    expect(leaked).toBe(false);
    await master.goto(sb.url+'/#/');
    await master.getByLabel('Começar com').selectOption('pilot');
    await master.getByLabel('Nome da campanha').fill('Turno');
    await master.getByRole('button',{name:/Criar \(/}).click();
    await master.getByText(/evento #1 · tudo salvo/).waitFor();
    await master.locator('.planning summary').first().click();
    await master.getByLabel('Verdade privada').fill(secret);
    await master.getByLabel('Rotas de evidência 1').fill('Guarita');
    await master.getByText(/Risco de bloqueio/).waitFor();
    await master.getByLabel('Rotas de evidência 1').fill('Guarita\nTestemunha');
    expect(await master.getByText(/Risco de bloqueio/).count()).toBe(0);
    await master.getByLabel('Local da cena').fill('Estação das brumas');
    await press(master,'Guardar roteiro privado');
    await master.getByText(/evento #2 · tudo salvo/).waitFor();
    await master.reload();
    await master.getByText('ao vivo').waitFor();
    await section(master,'Cena');
    await previewShot(master,'rascunho');
    const pilotCode=await master.locator('.meta code').innerText();
    await player.goto(sb.url+'/#/');
    await player.getByLabel('Código de convite').fill(pilotCode);
    await press(player,'Entrar');
    await player.getByText('ao vivo').waitFor();
    expect(await player.content()).not.toContain('Estação das brumas');
    await section(master,'Painel do mestre');
    const desk=master.getByLabel('Oficina do mestre');
    await desk.selectOption('Ensaio');
    await press(master,'Exigir teste para achar');
    await master.getByText(/Experimente outra abordagem/).waitFor();
    await press(master,'Pedir teste de exposição');
    await press(master,'Avançar a cena');
    await master.getByText(/Ensaio encerrado/).waitFor();
    await master.getByText(/evento #2 · tudo salvo/).waitFor();
    await desk.selectOption('Roteiro');
    await previewShot(master,'oficina',1440);
    await previewShot(master,'oficina-celular',390);
    await press(master,'Publicar cena no grupo');
    await player.getByText('Estação das brumas').waitFor();
    await player.reload();
    await player.getByText('Estação das brumas').waitFor();
    expect(await player.content()).not.toContain(secret);
    expect(await player.content()).not.toContain('Ordem rasurada');
    expect(leaked).toBe(false);
    await desk.selectOption('Biblioteca');
    await master.getByLabel('Módulo').selectOption({index:2});
    await master.locator('.scene-print').waitFor();
    await master.getByLabel('Adapte antes de guardar').fill(secret+' módulo');
    await press(master,'Guardar como nota secreta');
    await master.getByText(/Confira em Notas secretas/).waitFor();
    await desk.selectOption('Improviso');
    await master.getByLabel('Região e situação').selectOption('2');
    await master.getByLabel('Preciso de').selectOption('Rumor');
    expect(await master.getByLabel('Adapte antes de guardar').inputValue()).toContain('anúncio');
    await desk.selectOption('Encerramento');
    await master.getByLabel('Resumo público').fill('Retomamos a busca');
    await master.getByLabel('Pendências e dívidas').fill('Consultar jornal');
    await master.getByLabel('Aprendizados e progresso').fill('Reconhecemos os horários');
    await master.getByLabel('Primeira pergunta da volta').fill('Quem chega primeiro?');
    await press(master,'Revisar e publicar resumo');
    await player.reload();
    await player.locator('summary').filter({hasText:/Retomar · Quem chega/}).click();
    await player.getByText(/Consultar jornal/).waitFor();
    expect(await player.getByLabel('Oficina do mestre').count()).toBe(0);
    await desk.selectOption('Copiloto');
    await master.getByLabel('Destinatário').selectOption('Privado');
    await press(master,'Verdade privada do roteiro');
    await press(master,'Montar prévia local');
    expect(await master.getByLabel('Prévia editável').inputValue()).toContain(secret);
    await master.getByLabel('Destinatário').selectOption('Grupo');
    expect(await master.getByLabel('Prévia editável').count()).toBe(0);
    await press(master,'Cena publicada');
    await press(master,'Montar prévia local');
    await press(master,'Copiar prévia revisada');
    await master.getByText(/Texto copiado/).waitFor();
    const shared=await master.evaluate(()=>navigator.clipboard.readText());
    expect(shared).toContain('Estação das brumas');
    expect(shared).not.toContain(secret);
    expect(shared).not.toContain(pilotCode);
    expect(await master.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
    expect(leaked).toBe(false);
    await section(master,'Dossiê');
    await press(master,'Pistas privadas');
    expect(await master.getByRole('button',{name:'Revelar ao grupo'}).count()).toBe(4);
    await section(master,'Painel do mestre');
    await press(master,'Personagem');
    await master.getByLabel('Nome do personagem').fill('Eva');
    await master.getByLabel(ownerLabel).selectOption({label:'jogador'});
    await press(master,'Criar ficha');
    for(const page of [master,player]){
      await section(page,'Fichas');
      await page.getByText(/Investigador sem poção/).first().waitFor();
      expect(await page.getByRole('button',{name:'Atuação e avanço'}).count()).toBe(0);
      await press(page,'Formação');
    }
    player.on('dialog',d=>void d.accept());
    await player.getByText(/Distribuir atributos · 6/).click();
    const confirmAttrs=player.getByRole('button',{name:'Confirmar atributos'});
    expect(await confirmAttrs.isDisabled()).toBe(true);
    const allocation=player.locator('.distribution');
    for(const [key,score] of [['Percepção','3'],['Intelecto','3'],['Presença','2'],['Vontade','2']])
      await allocation.getByLabel(key).selectOption(score);
    expect(await player.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
    await confirmAttrs.click();
    await master.locator('.attrs').getByText('Intelecto 3').waitFor();
    await master.getByLabel('Ofício').fill('Escriturária');
    await master.getByLabel('Talento ou especialidade').fill('Escalas');
    await master.getByLabel('Vínculo público').fill('Chefe da guarita');
    await master.getByLabel('Recurso cotidiano').fill('Livro de ponto');
    await press(master,'Registrar formação');
    await player.getByText('Planejar treino').click();
    await player.getByLabel('Competência a desenvolver').fill('Ler escalas');
    await player.getByLabel('Oportunidade real').fill('Praticar com a chefe');
    await press(player,'Guardar treino');
    await player.getByText(/Treino em curso/).waitFor();
    await player.getByText('Propor avanço por feito ou treino').click();
    await player.getByLabel('Demonstração nova').fill('Reconstruí o turno pela folha de ponto');
    await player.getByLabel('Nova conquista mundana').fill('Auditoria');
    await player.getByLabel('Custo ou limite concreto').fill('Preciso do original');
    await press(player,'Propor conquista');
    await master.getByLabel('Decisão da formação').selectOption('yes');
    expect(await player.getByLabel('Decisão da formação').count()).toBe(0);
    await master.getByLabel('Motivo da decisão').fill('Verificou duas vias');
    await press(master,'Registrar decisão');
    await player.getByText('Perícia · Competente').waitFor();
    await master.getByText('Condição narrativa').click();
    await master.getByLabel('Condição pública').fill('Exausta');
    await master.getByLabel('Efeito na cena').fill('Requer auxílio');
    await master.getByLabel('Como sair da condição').fill('Dormir');
    await press(master,'Aplicar condição');
    await player.locator('.char .warn').filter({hasText:'Dormir'}).waitFor();
    await player.reload();
    await section(player,'Cena');
    await previewShot(player,'investigadora',1440);
    await previewShot(player,'investigadora-telefone',390);
    await player.getByText('Como agir com Eva').click();
    await player.locator('.scene').getByText('Perícia · Competente').waitFor();
    await player.locator('.scene').getByText(/Intelecto 3/).waitFor();
    expect(await player.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
    expect(leaked).toBe(false);

    // Uma ficha consultada não deve mudar quem pode agir na Cena.
    await section(master,'Cena');
    await previewShot(master,'cena-publicada',1440);
    await previewShot(master,'cena-tablet',768);
    await section(master,'Painel do mestre');
    await press(master,'Personagem');
    const npc='Isabel '+ 'Fernandes '.repeat(7)+'Luz';
    expect(npc.length).toBe(80);
    await master.getByLabel('Nome do personagem').fill(npc);
    await master.getByLabel(ownerLabel).selectOption('npc');
    await master.getByLabel('Atributos iniciais').selectOption('balanced');
    await press(master,'Criar ficha');
    await section(player,'Fichas');
    await previewShot(player,'formacao',1440);
    const selector=player.locator('.roster>label select');
    await selector.selectOption({label:npc});
    await ensureLayout(player,[320,390,768,1440]);
    await section(player,'Cena');
    await player.getByText('Como agir com Eva').focus();
    await player.keyboard.press('Enter');
    await player.getByRole('link',{name:'Abrir ficha',exact:true}).click();
    await player.locator('.identity h3').filter({hasText:'Eva'}).waitFor();
    await section(master,'Painel do mestre');
    await press(master,'Oficina');
    await desk.selectOption('Roteiro');
    await master.locator('.planning summary').first().click();
    const long=(prefix:string,n=600)=>prefix+' O funcionário confere os bilhetes e procura a assinatura correta.'.repeat(12).slice(0,n-prefix.length-1)+'!';
    const fields=[long('Local',140),long('“Às 00h13, ouvi o apito.” Situação'),long('Sabemos'),long('Decisão'),long('Risco'),long('Próximo')];
    for(const [i,key] of ['place','situation','known','decision','risk','next'].entries())
      await master.locator('.planning [name='+key+']').fill(fields[i]);
    await press(master,'Guardar roteiro privado');
    const saved=master.locator('.planning>div>.dispatch').filter({hasText:'Prévia salva'});
    await saved.getByText(fields[0]).waitFor();
    expect(await saved.locator('.prose i').innerText()).toBe('“Às 00h13, ouvi o apito.”');
    const reviewed=await saved.innerText();
    for(const value of fields)expect(reviewed).toContain(value);
    expect(reviewed).not.toContain(secret);
    await ensureLayout(master,[320,1440]);
    await press(master,'Publicar cena no grupo');
    await section(player,'Cena');
    await player.locator('.story h2').filter({hasText:fields[0]}).waitFor();
    await section(master,'Cena');
    for(const page of [master,player]){
      for(const images of [true,false]){
        if(!images){
          await page.route('**/gravuras/**',route=>route.abort());
          await page.route('**/tipos/**',route=>route.abort());
          await page.reload();
          await page.getByText('ao vivo').waitFor();
          await page.locator('.story img[hidden]').waitFor({state:'attached'});
        }else await page.locator('.story img').evaluate(img=>(img as HTMLImageElement).decode());
        await ensureLayout(page,[320,390,768,1440]);
        await checkTextSpacing(page);
        if(page===player) {
          await previewShot(page,images?'extremos':'sem-gravuras',320);
          await page.setViewportSize({width:320,height:680});
          await page.getByRole('button',{name:'Ir à decisão e ao risco'}).focus();
          await page.keyboard.press('Enter');
          await page.locator('.decision:focus').waitFor();
        }
        expect(await page.locator('.story .prose i').innerText()).toBe('“Às 00h13, ouvi o apito.”');
        const text=await page.locator('.scene').innerText();
        for(const value of fields)expect(text).toContain(value);
        const decision=page.locator('.decision > h3,.decision > .stakes');
        expect(await decision.count()).toBe(2);
        for(const element of await decision.all()){
          expect(await element.isVisible()).toBe(true);
          expect(await element.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);
        }
        if(page===player)expect(await player.content()).not.toContain(secret);
      }
    }
    await section(player,'Fichas');
    await selector.selectOption({label:npc});
    await ensureLayout(player,[320,1440]);
    await checkTextSpacing(player);
    await section(player,'Fatos');
    const note='Observação '+ 'A'.repeat(3989);
    await send(player,'Nova pista',note);
    await checkTextSpacing(player);
    expect(await player.locator('.log .prose').last().textContent()).toBe(note);
    await ensureLayout(player,[320,1440]);
    expect(leaked).toBe(false);
  } finally {
    await browser?.close();
    await web?.close();
    await mf?.dispose();
    await sb.pg.close();
  }
}
