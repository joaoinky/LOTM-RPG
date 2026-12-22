import { Imprint, Index } from '../Identity';
import { Factions } from './Factions';
import { Catalog } from './Catalog';
import rules from '../../shared/rules.json';
import { CaseFile, Journal } from './Case';
import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { AckMessage, ActionInput } from '../../shared/protocol';
import type { Character, Item, Rarity } from '../../shared/state';
import { api, createSessionClient, getSupabase } from '../api';
import type { SessionClient } from '../realtime/client';

interface Member {
  user_id: string;
  role: 'master' | 'player';
  revoked_at: string | null;
  profiles: { display_name: string } | null;
}

function useClient(campaignId: string) {
  const client = useMemo(() => createSessionClient(campaignId), [campaignId]);
  useEffect(() => {
    client.start();
    return () => client.stop();
  }, [client]);
  // re-render a cada mudança do cliente
  const version = useSyncExternalStore(
    (cb) => client.subscribe(cb),
    () =>
      `${client.status}:${client.seq}:${client.lastPersistedSeq}:${client.pending.size}:${JSON.stringify(client.presence)}:${client.persistWarning}`,
  );
  return { client, version };
}

const STATUS_LABEL: Record<string, string> = {
  idle: 'iniciando',
  connecting: 'conectando…',
  syncing: 'sincronizando…',
  live: 'ao vivo',
  reconnecting: 'reconectando…',
  revoked: 'acesso revogado',
  stopped: 'desconectado',
};

export function RoomPage({ campaignId, session }: { campaignId: string; session: Session }) {
  const { client } = useClient(campaignId);
  const [members, setMembers] = useState<Member[]>([]);
  const [campaign, setCampaign] = useState<{ name: string; invite_code: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [campaignError, setCampaignError] = useState(false);
  const [membersError, setMembersError] = useState(false);
  const me = session.user.id;
  const isMaster = client.role === 'master';
  const s = client.state;

  useEffect(() => {
    let active = true;
    void (async () => {
      const sb = await getSupabase();
      const { data } = await sb.from('campaigns').select('name, invite_code').eq('id', campaignId).single();
      if (active) setCampaignError(!data);
      if (active && data) setCampaign(data);
    })();
    return () => {
      active = false;
    };
  }, [campaignId, retry]);

  // Jogadores podem entrar depois que o mestre já abriu o painel.
  const presentIds = client.presence
    .map((p) => p.userId)
    .sort()
    .join(',');
  useEffect(() => {
    let active = true;
    void (async () => {
      const sb = await getSupabase();
      const { data } = await sb
        .from('campaign_members')
        .select('user_id, role, revoked_at, profiles(display_name)')
        .eq('campaign_id', campaignId);
      if (active) setMembersError(!data);
      if (active && data) setMembers(data as unknown as Member[]);
    })();
    return () => {
      active = false;
    };
  }, [campaignId, presentIds, retry]);

  const nameOf = (uid: string | null) =>
    members.find((m) => m.user_id === uid)?.profiles?.display_name || (uid ? uid.slice(0, 8) : '—');

  async function act(action: ActionInput) {
    const ack: AckMessage = await client.perform(action);
    if (ack.status === 'rejected') setToast(`Recusado: ${ack.message ?? ack.code}`);
    else if (ack.status === 'pending') setToast('Operação crítica reservada — aguardando confirmação do banco.');
    return ack;
  }

  const chars = Object.values(s.characters).sort((a, b) => a.name.localeCompare(b.name));
  const itemsOf = (cid: string) => Object.values(s.items).filter((i) => i.characterId === cid);
  const unsaved = client.seq - client.lastPersistedSeq;

  return (
    <main className="page room">
      <div className="sky"><Imprint/>
      <header className="bar">
        <a aria-label="Voltar às campanhas" href="#/" className="ghost">
          ←
        </a>
        <h1>{campaign?.name ?? 'Campanha'}</h1>
        <span role="status" className={`pill ${client.status}`}>
          {STATUS_LABEL[client.status]}
        </span>
      </header></div>
      <div className="meta muted">
        <strong className="role">{!client.role ? 'Conectando' : isMaster ? 'Mestre' : 'Jogador'}</strong> · evento #{client.seq} ·{' '}
        {client.status !== 'live'
          ? 'aguardando conexão'
          : client.pending.size
            ? 'enviando alterações…'
            : unsaved > 0
              ? `${unsaved} alteração(ões) aguardando o banco`
              : 'tudo salvo'}
        {client.persistWarning && <span className="warn"> · {client.persistWarning}</span>}
        {isMaster && campaign && (
          <>
            {' '}
            · convite: <code>{campaign.invite_code}</code>{' '}
            <button
              className="small"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(campaign.invite_code);
                  setToast('Convite copiado');
                } catch {
                  setToast('Selecione e copie o código do convite manualmente.');
                }
              }}
            >
              Copiar convite
            </button>
          </>
        )}
      </div>
      {client.status === 'reconnecting' && (
        <p role="status">Reconectando automaticamente. Mantenha a página aberta para retomar a sessão.</p>
      )}
      {client.status === 'revoked' && (
        <p role="alert">
          Seu acesso foi encerrado. <a href="#/">Voltar às campanhas</a>
        </p>
      )}
      {(campaignError || membersError) && (
        <p role="alert" className="error">
          Não foi possível carregar {campaignError ? 'os dados da campanha' : 'os participantes'}.{' '}
          <button className="small" onClick={() => setRetry((n) => n + 1)}>
            Tentar novamente
          </button>
        </p>
      )}
      {toast && (
        <p className="notice" role="status">
          {toast}{' '}
          <button className="small ghost" onClick={() => setToast(null)}>
            Fechar
          </button>
        </p>
      )}

      <Index master={isMaster} mural={isMaster || !!s.dispatches?.length} />
      <fieldset className="room-content" disabled={client.status !== 'live'}>
        <section className="present">
          <h2>Presentes</h2>
          <ul className="chips">
            {client.presence.map((p) => (
              <li key={p.userId}>
                {nameOf(p.userId)} {p.role === 'master' && '★'} {p.connections > 1 && `(${p.connections} dispositivos)`}
              </li>
            ))}
          </ul>
        </section>

        <div className="investigation">
          <CaseFile state={s} master={isMaster} act={act} />
        <section className="record">
          <h2>Fatos observados · registro do grupo</h2>
          {!s.log.length && <p className="muted">Registre algo que todos viram ou ouviram. Sugira explicações no dossiê.</p>}
          <ul className="log">
            {s.log.map((l) => (
              <li key={l.id}>
                <b>{nameOf(l.authorId)}:</b> {l.body}
              </li>
            ))}
          </ul>
          <TextForm placeholder="Nova pista ou anotação pública" onSubmit={(body) => act({ kind: 'log.add', body })} />
        </section>
        </div>
        <section className="roster">
          <h2>Personagens</h2>
          {client.status === 'live' && isMaster && !chars.length && (
            <p className="guide">
              {members.some((m) => m.role === 'player' && !m.revoked_at)
                ? 'Escolha o jogador no painel do mestre e crie a primeira ficha.'
                : 'Copie o convite e envie ao grupo. Quando alguém entrar, escolha essa pessoa ao criar a ficha.'}
            </p>
          )}
          {client.status === 'live' && !isMaster && !chars.some((c) => c.ownerId === me) && (
            <p className="guide">
              O mestre vai criar sua ficha. Enquanto isso, registre uma pista abaixo para toda a mesa.
            </p>
          )}
          <div className="cards">
            {chars.map((c) => (
              <CharacterCard
                key={c.id}
                session={s.session ?? 1}
                c={c}
                items={itemsOf(c.id)}
                others={chars.filter((o) => o.id !== c.id)}
                ownerName={nameOf(c.ownerId)}
                canEdit={isMaster || c.ownerId === me}
                isMaster={isMaster}
                act={act}
              />
            ))}
          </div>
        </section>

        <Factions key={campaignId} state={s} master={isMaster} act={act} />
        {isMaster && (
          <MasterPanel
            client={client}
            members={members}
            chars={chars}
            act={act}
            nameOf={nameOf}
            campaignId={campaignId}
            onToast={setToast}
          />
        )}

      </fieldset>
    </main>
  );
}

function CharacterCard(props: {
  session: number;
  c: Character;
  items: Item[];
  others: Character[];
  ownerName: string;
  canEdit: boolean;
  isMaster: boolean;
  act: (a: ActionInput) => Promise<AckMessage>;
}) {
  const { c, items, canEdit, isMaster, act } = props;
  const upd = (changes: { hp?: number; sanity?: number }) =>
    act({ kind: 'character.update', characterId: c.id, changes, expectedVersion: c.version });
  return (
    <article className="card char">
      <h3>
        {c.name}{' '}
        <small className="muted">
          — {c.pathway ? (c.sequence === 8 ? 'Caminho de ' : '') + c.pathway + ' · Sequência ' + c.sequence : 'Investigador sem poção'}
        </small>
      </h3>
      <p className="muted">Jogador: {props.ownerName}</p>
      {canEdit && !isMaster && !items.length && (
        <p className="guide">Esta é sua ficha. Para começar, digite um item e toque em Adicionar.</p>
      )}
      <Stat label="PV" value={c.hp} max={c.maxHp} canEdit={canEdit} onChange={(hp) => upd({ hp })} />
      <Stat
        label="Sanidade"
        value={c.sanity}
        max={c.maxSanity}
        canEdit={canEdit}
        onChange={(sanity) => upd({ sanity })}
      />
      {Object.keys(c.attributes).length > 0 && (
        <p className="attrs">
          {Object.entries(c.attributes).map(([k, v]) => (
            <span key={k}>
              {k} {v}
            </span>
          ))}
        </p>
      )}
      <h4>Inventário</h4>
      <ul className="inv">
        {items.map((it) => (
          <li key={it.id} className={it.rarity}>
            {it.name} ×{it.quantity} {it.rarity !== 'common' && <em>({it.rarity === 'rare' ? 'raro' : 'artefato'})</em>}
            {it.artifact && (
              <article className="dispatch">
                <strong>Efeito</strong> {it.artifact.effect}
                <p>
                  <strong>Preço</strong> {it.artifact.cost}
                </p>
                <strong>Contenção</strong> {it.artifact.containment}
                <p>Combine a ativação com o mestre. Consumir remove uma unidade.</p>
              </article>
            )}
            {canEdit && (
              <>
                <button
                  className="small"
                  aria-label={`${it.artifact ? 'Consumir' : 'Usar'} ${it.name}`}
                  onClick={() => {
                    if (!it.artifact || confirm('Remover uma unidade de ' + it.name + ' do inventário?'))
                      void act({ kind: 'item.consume', itemId: it.id, quantity: 1 });
                  }}
                >
                  {it.artifact ? 'Consumir unidade' : 'usar'}
                </button>
                {props.others.length > 0 && (
                  <select
                    className="small"
                    aria-label={`Transferir ${it.name} para`}
                    value=""
                    onChange={(e) =>
                      e.target.value &&
                      act({ kind: 'item.transfer', itemId: it.id, toCharacterId: e.target.value, quantity: 1 })
                    }
                  >
                    <option value="">dar →</option>
                    {props.others.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {canEdit && <AddItem characterId={c.id} allowRare={isMaster} act={act} />}
      <Journal c={c} items={items} master={isMaster} canEdit={canEdit} act={act} session={props.session} />
    </article>
  );
}

function Stat({
  label,
  value,
  max,
  canEdit,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  canEdit: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <div className="stat">
      <span>{label}</span>
      {canEdit && (
        <button
          aria-label={`Diminuir ${label}`}
          className="small"
          onClick={() => onChange(Math.max(0, value - 1))}
          disabled={value <= 0}
        >
          −
        </button>
      )}
      <meter aria-label={label} min={0} max={max} value={value} />
      <b>
        {value}/{max}
      </b>
      {canEdit && (
        <button
          aria-label={`Aumentar ${label}`}
          className="small"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
        >
          +
        </button>
      )}
    </div>
  );
}

function AddItem({
  characterId,
  allowRare,
  act,
}: {
  characterId: string;
  allowRare: boolean;
  act: (a: ActionInput) => Promise<AckMessage>;
}) {
  const [name, setName] = useState('');
  const [rarity, setRarity] = useState<Rarity>('common');
  return (
    <form
      className="row"
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const ack = await act({
          kind: 'item.add',
          ...(rarity === 'artifact'
            ? {
                artifact: {
                  effect: String(fields.get('effect')),
                  cost: String(fields.get('cost')),
                  containment: String(fields.get('containment')),
                },
              }
            : {}),
          characterId,
          itemId: crypto.randomUUID(),
          name,
          quantity: 1,
          rarity,
        });
        if (ack.status !== 'rejected') {
          setName('');
          setRarity('common');
        }
      }}
    >
      <input
        aria-label="Novo item"
        placeholder="Novo item"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        maxLength={80}
      />
      {allowRare && (
        <select aria-label="Raridade" value={rarity} onChange={(e) => setRarity(e.target.value as Rarity)}>
          <option value="common">comum</option>
          <option value="rare">raro</option>
          <option value="artifact">artefato</option>
        </select>
      )}
      {rarity === 'artifact' && (
        <div className="case-form">
          <small>Cartão público. Registre segredos nas notas do mestre.</small>
          <label>
            Efeito do artefato
            <input required maxLength={600} name="effect" />
          </label>
          <label>
            Preço conhecido
            <input required maxLength={600} name="cost" />
          </label>
          <label>
            Como conter
            <input required maxLength={600} name="containment" />
          </label>
        </div>
      )}
      <button className="small" disabled={!name.trim()}>
        Adicionar
      </button>
    </form>
  );
}

function TextForm({ placeholder, onSubmit }: { placeholder: string; onSubmit: (v: string) => Promise<AckMessage> }) {
  const [v, setV] = useState('');
  return (
    <form
      className="row"
      onSubmit={async (e: FormEvent) => {
        e.preventDefault();
        const ack = await onSubmit(v);
        if (ack.status !== 'rejected') setV('');
      }}
    >
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={v}
        onChange={(e) => setV(e.target.value)}
        required
      />
      <button className="small" disabled={!v.trim()}>
        Enviar
      </button>
    </form>
  );
}

function MasterPanel(props: {
  client: SessionClient;
  members: Member[];
  chars: Character[];
  campaignId: string;
  act: (a: ActionInput) => Promise<AckMessage>;
  nameOf: (uid: string | null) => string;
  onToast: (s: string) => void;
}) {
  const { client, members, chars, act } = props;
  const [name, setName] = useState('');
  const [pathway, setPathway] = useState('');
  const [creating, setCreating] = useState(false);
  const [owner, setOwner] = useState('');
  const [hp, setHp] = useState(10);
  const players = members.filter((m) => m.role === 'player' && !m.revoked_at);

  return (
    <section className="master">
      <h2>Painel do mestre</h2>
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!owner || creating) return;
          setCreating(true);
          try {
            const ack = await act({
              kind: 'character.create',
              characterId: crypto.randomUUID(),
              ownerId: owner === 'npc' ? null : owner,
              name: name.trim(),
              pathway,
              maxHp: hp,
              maxSanity: 10,
            });
            if (ack.status !== 'rejected') {
              setName('');
              setOwner('');
              setPathway('');
            }
          } finally {
            setCreating(false);
          }
        }}
      >
        <h3>Novo personagem</h3>
        <input
          aria-label="Nome do personagem"
          maxLength={80}
          placeholder="Nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <label>
          Caminho inicial
          <select value={pathway} onChange={(e) => setPathway(e.target.value)}>
            <option value="">Investigador sem poção</option>
            {rules.paths.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </select>
        </label>
        <label>
          PV máx. <input type="number" min={1} max={999} value={hp} onChange={(e) => setHp(Number(e.target.value))} />
        </label>
        <label htmlFor="character-owner">Quem controla a ficha?</label>
        <select id="character-owner" required value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="" disabled>
            Escolha o jogador ou PNJ
          </option>
          <option value="npc">PNJ (sem jogador)</option>
          {players.map((p) => (
            <option key={p.user_id} value={p.user_id}>
              {props.nameOf(p.user_id)}
            </option>
          ))}
        </select>
        <button disabled={creating || !name.trim() || !(owner === 'npc' || players.some((p) => p.user_id === owner))}>
          {creating ? 'Criando…' : 'Criar ficha'}
        </button>
      </form>

      <div className="card secret">
        <h3>Notas secretas (só você recebe)</h3>
        {!client.state.masterNotes.length && <p className="muted">Anote motivos ocultos e preparativos da próxima cena.</p>}
        <ul>
          {client.state.masterNotes.map((n) => (
            <li key={n.id}>{n.body}</li>
          ))}
        </ul>
        <TextForm
          placeholder="Segredo da trama"
          onSubmit={(body) => act({ kind: 'master.note', body, characterId: null })}
        />
      </div>

      <div className="card">
        <h3>Participantes</h3>
        {!players.length && <p className="muted">Os jogadores aparecem aqui ao entrar com o convite.</p>}
        <ul>
          {players.map((p) => (
            <li key={p.user_id} className="row">
              {props.nameOf(p.user_id)}
              <button
                className="small danger"
                onClick={async () => {
                  if (!confirm('Revogar o acesso deste jogador?')) return;
                  try {
                    await api(`/api/campaigns/${props.campaignId}/members/${p.user_id}/revoke`, { method: 'POST' });
                    props.onToast('Acesso revogado.');
                  } catch (e) {
                    props.onToast(String((e as Error).message));
                  }
                }}
              >
                revogar
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Catalog key={props.campaignId} campaignId={props.campaignId} chars={chars} act={act}/>
    </section>
  );
}
