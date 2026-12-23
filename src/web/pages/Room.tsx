import {Allocation,Development} from './Attributes';
import {initial,validInitial} from '../../shared/human';
import {RecapCard} from './Workshop';
import { CareerPanel,Options } from './Career';
import { PreparationDesk,PublicScene } from './PreparationDesk';
import { Recovery } from './Recovery';
import { Guide, HelpLink, titles, type Topic } from '../Guide';
import { Herald } from '../Etching';
import { Imprint } from '../Identity';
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
      `${client.status}:${client.seq}:${client.lastPersistedSeq}:${client.confirmation}:${Array.from(client.pending.values(),p=>p.status).join()}:${client.pending.size}:${JSON.stringify(client.presence)}:${client.persistWarning}`,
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

export function RoomPage({ campaignId, session, area, help, kind }: { campaignId: string; session: Session; area:string;help:boolean;kind?:string }) {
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
    if (client.pending.get(ack.actionId)?.status==='unknown') setToast('Sem confirmação. Confira a mesa antes de repetir.');
    else if (ack.status === 'rejected') setToast(`Recusado: ${ack.message ?? ack.code}`);

    return ack;
  }

  useEffect(()=>{
    if(client.status==='live' && isMaster && location.hash.endsWith('/painel/preparar')){
      location.replace('#/c/'+campaignId+'/painel');
      if(!client.seq) void act({kind:'pilot.load'});
    }
  },[client.status,isMaster,campaignId]);

  const chars = Object.values(s.characters).sort((a, b) => a.name.localeCompare(b.name));
  const itemsOf = (cid: string) => Object.values(s.items).filter((i) => i.characterId === cid);
  const unsaved = client.seq - client.lastPersistedSeq;

  const root = '#/c/'+campaignId;
  const links:Topic[]=['cena','dossie','fichas','fatos'];
  if(isMaster || s.dispatches?.length) links.push('faccoes');
  if(isMaster) links.push('painel','acervo');
  const page=links.find(k=>k===area)??'cena';
  const base=root+'/'+page;
  const [chosen,choose]=useState('');
  const current=chars.find(c=>c.id===chosen)??chars.find(c=>c.ownerId===me)??chars[0];
  const next = isMaster && !chars.length ? 'painel' : s.clues?.length?'dossie':'fatos';
  const latest=s.log.at(-1);
  const update=s.dispatches?.[0];
  useEffect(()=>{
    if(client.status==='live' && (page!==area || (kind && !isMaster)))
      location.replace(base+(help?'/guia':''));
  },[client.status,base,help,kind,area,page,isMaster]);
  useEffect(()=>{
    window.scrollTo(0,0);
    const title=document.querySelector<HTMLElement>(help?'.quick':'.page-title');
    if(title){title.tabIndex=-1;title.focus({preventScroll:true});}
  },[help,page,kind]);
  return <>
    {help && <Guide topic={page} base={base} master={isMaster && client.status==='live'} campaignId={campaignId} kind={kind}/>}
    <main hidden={help} className="page room">
      <header className="cabinet">
        <a href="#/" aria-label="Voltar às campanhas"><Imprint/><span className="back-home">← Campanhas</span></a>
        <strong>{campaign?.name??'Campanha'}</strong>
        <span role="status" className={`pill ${client.status}`}>{STATUS_LABEL[client.status]}</span>
        <HelpLink base={base}/>
      </header>
      <nav className="chapters" aria-label="Seções da mesa">
        {links.map(k=><a key={k} href={root+'/'+k} aria-current={page===k?'page':undefined}>{titles[k]}</a>)}
      </nav>
      <div className="meta muted">
        {!client.role ? 'Conectando' : isMaster ? 'Mestre' : 'Jogador'} · evento #{client.seq} ·{' '}
        {client.status !== 'live'
          ? 'aguardando conexão'
          : client.pending.size
            ? [...client.pending.values()].some(p=>p.status==='unknown')?'resultado incerto · confira antes de repetir':[...client.pending.values()].some(p=>p.status==='pending')?'operação crítica reservada · aguardando banco':'enviando alterações…'
            : unsaved > 0
              ? `${unsaved} alteração(ões) aguardando o banco`
              : 'tudo salvo'}
        {client.confirmation && !client.pending.size && <span role="status"> · {client.confirmation}</span>}
        {client.persistWarning && <span className="warn"> · {client.persistWarning}</span>}
        {isMaster && campaign && page==='cena' && (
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

      <div className={'folio folio-'+page}>
        <aside className="frontispiece">
          <Herald key={page} motif={page}/>
          <small>{isMaster?'Mestre':'Jogador'} · sessão {s.session??1}</small>
          <h1 className="page-title">{titles[page]}</h1>
          {page!=='cena' && <a className="return" href={root+'/cena'}>← Voltar à cena</a>}
        </aside>
        <fieldset className="room-content" disabled={client.status !== 'live'}>
        {page==='cena' && <div className="scene">
          <small>{s.scene?'Cena publicada':s.pressure?'Pressão da cena':'Em andamento'}</small>
          {s.scene?<PublicScene scene={s.scene}/>:<h2>{s.pressure?.label??campaign?.name??'Início da sessão'}</h2>}
          {isMaster && <a href={root+'/painel'}>{s.plan?'Retomar preparação privada':'Preparar cena'}</a>}
          {s.pressure && <p className="pressure"><progress max={4} value={s.pressure.step} aria-label="Pressão"/> {s.pressure.step}/4 {s.pressure.step===4?'· Pressão máxima':''}</p>}
          {!s.scene && latest && <blockquote><small>Último fato · {nameOf(latest.authorId)}</small>{latest.body.slice(0,220)}{latest.body.length>220 && "…"}</blockquote>}
          {!s.scene && (!chars.length ? <p>{isMaster ? (members.some(m=>m.role==='player'&&!m.revoked_at)
            ?'Escolha o jogador no painel do mestre e crie a primeira ficha.'
            :'Copie o convite e envie ao grupo. Prepare uma ficha enquanto espera.')
            :'O mestre vai criar sua ficha. Você já pode registrar uma observação.'}</p>
            : !latest && <p>{isMaster?'Descreva a primeira cena e pergunte o que o grupo quer investigar.':'O que chamou sua atenção? Conte ao grupo o que quer investigar.'}</p>)}
          <div className="actions">
            <a className="primary" href={root+'/'+next}>{next==='painel'?'Criar personagem':next==='dossie'?'Examinar pistas':'Registrar um fato'}</a>
            <a href={root+'/'+(next==='fatos'?'dossie':'fatos')}>{next==='fatos'?'Abrir dossiê':'Ver fatos'}</a>
          </div>
          <RecapCard s={s}/>
          <Options c={current && (isMaster||current.ownerId===me)?current:undefined} root={root}/>
          {s.dispatches?.filter(d=>d.promise&&!d.promise.resolution).map(d=><a className="news" key={d.id} href={root+'/faccoes'}>
            {(s.session??1)>=d.promise!.due?'Cobrança em aberto':'Compromisso'} · {d.alias} · sessão {d.promise!.due}
          </a>)}
          {update && <a className="news" href={root+'/faccoes'}>{update.category} · {update.alias} →</a>}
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

        </div>}
        <div hidden={page!=='dossie'}>
          <CaseFile state={s} master={isMaster} act={act} />
        </div>
        <div hidden={page!=='fatos'}><section className="record">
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
        <section hidden={page!=='fichas'} className="roster">
          {!current && <p>{isMaster?<a href={root+'/painel'}>Criar a primeira ficha</a>:'O mestre ainda não criou fichas.'}</p>}
          {chars.length>1 && <label>Personagem<select value={current?.id} onChange={e=>choose(e.target.value)}>
            {chars.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>}
          <div className="cards">
            {chars.filter(c=>c===current).map((c) => (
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

        <div hidden={page!=='faccoes'}><Factions key={campaignId} state={s} master={isMaster} act={act} /></div>
        {isMaster && <div hidden={page!=='acervo'}><Catalog key={campaignId} campaignId={campaignId} chars={chars} act={act}/></div>}
        {isMaster && <div hidden={page!=='painel'}>
          <PreparationDesk s={s} act={act} root={root}/>
          <MasterPanel
            client={client}
            members={members}
            chars={chars}
            act={act}
            nameOf={nameOf}
            campaignId={campaignId}
            onToast={setToast}
          />
          <Recovery state={s} ready={!client.pending.size && !unsaved} act={act} members={members.filter(m=>!m.revoked_at).map(m=>({id:m.user_id,name:nameOf(m.user_id)}))}/>
        </div>}
      </fieldset>
      </div>
    </main>
  </>;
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
  const [tab,setTab]=useState('Inventário');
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
        <p className="guide">Esta é sua ficha. Em Formação, combine seu ofício com o mestre. No inventário, adicione o que carrega.</p>
      )}
      <Stat label="PV" value={c.hp} max={c.maxHp} canEdit={canEdit} onChange={(hp) => upd({ hp })} />
      <Stat
        label="Sanidade"
        value={c.sanity}
        max={c.maxSanity}
        canEdit={canEdit}
        onChange={(sanity) => upd({ sanity })}
      />
      <Development c={c} control={canEdit} master={isMaster} act={act}/>
      {Object.keys(c.attributes).length > 0 && (
        <p className="attrs">
          {Object.entries(c.attributes).map(([k, v]) => (
            <span key={k}>
              {k} {v}
            </span>
          ))}
        </p>
      )}
      <div className="switch">
        {['Inventário','Formação',...(rules.paths.some(p=>p.name===c.pathway)?['Atuação e avanço']:[])].map(label=>
          <button key={label} type="button" aria-pressed={tab===label} onClick={()=>setTab(label)}>{label}</button>)}
      </div>
      {c.career?.condition && <p className="warn">{c.career.condition.name} · {c.career.condition.effect} · Saída — {c.career.condition.exit}</p>}
      <div hidden={tab!=='Formação'}><CareerPanel c={c} master={isMaster} control={canEdit} act={act} session={props.session}/></div>
      <div hidden={tab!=='Inventário'}>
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
      </div>
      <div hidden={tab!=='Atuação e avanço'}><Journal c={c} items={items} master={isMaster} canEdit={canEdit} act={act} session={props.session} /></div>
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
  const [distribution,mode]=useState('later');
  const [values,change]=useState(initial);
  const [hp, setHp] = useState(10);
  const [desk,setDesk]=useState('Criar ficha');
  const players = members.filter((m) => m.role === 'player' && !m.revoked_at);

  return (
    <section className="master">
      <div className="switch wide" role="group" aria-label="Preparação">
        {['Criar ficha','Notas secretas','Participantes'].map(key=>
          <button key={key} aria-pressed={desk===key} onClick={()=>setDesk(key)}>{key==='Criar ficha'?'Personagem':key}</button>)}
      </div>
      <form hidden={desk!=='Criar ficha'}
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
              attributes:distribution==='later'?{}:distribution==='balanced'?initial(2):values,
              maxHp: hp,
              maxSanity: 10,
            });
            if (ack.status !== 'rejected') {
              setName('');
              setOwner('');
              setPathway('');
              mode('later');change(initial());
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
        <label>Atributos iniciais<select value={distribution} onChange={e=>mode(e.target.value)}>
          <option value="later">Distribuir depois na ficha</option>
          <option value="balanced">Equilibrado · todos em 2</option>
          <option value="custom">Distribuir agora</option>
        </select></label>
        {distribution==='custom' && <Allocation values={values} change={change}/>}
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
        <button disabled={creating || (distribution==='custom'&&!validInitial(values)) || !name.trim() || !(owner === 'npc' || players.some((p) => p.user_id === owner))}>
          {creating ? 'Criando…' : 'Criar ficha'}
        </button>
      </form>

      <div hidden={desk!=='Notas secretas'} className="card secret">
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

      <div hidden={desk!=='Participantes'} className="card">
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

    </section>
  );
}
