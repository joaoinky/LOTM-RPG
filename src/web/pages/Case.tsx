import { Prose } from '../Prose';
import {Plate, Icon} from '../Print';
import { useState, type ReactNode } from 'react';
import rules from '../../shared/rules.json';
import type { AckMessage, ActionInput } from '../../shared/protocol';
import type { Character, Item, SessionState } from '../../shared/state';

type Act = (action: ActionInput) => Promise<AckMessage>;
type Fields = (name: string) => string;

// Os campos só são limpos depois de o servidor aceitar a ação.
export function Entry({
  children,
  submit,
  label,
  disabled,
  reset = true,
}: {
  children: ReactNode;
  submit: (read: Fields) => Promise<AckMessage>;
  label: string;
  disabled?: boolean;
  reset?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <form
      className="case-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = e.currentTarget;
        const values = new FormData(form);
        setBusy(true);
        setError('');
        try {
          const ack = await submit((key) => String(values.get(key) ?? '').trim());
          if (ack.status === 'rejected') setError(ack.message ?? 'Confira os dados.');
          else if (reset) form.reset();
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <button disabled={busy || disabled}>{busy ? 'Enviando…' : label}</button>
      {error && (
        <span role="alert" className="error">
          {error}
        </span>
      )}
    </form>
  );
}
export function Field({
  name,
  label,
  long = false,
  optional = false,
  value = '',
}: {
  name: string;
  label: string;
  long?: boolean;
  optional?: boolean;
  value?: string;
}) {
  const props = { name, defaultValue: value, required: !optional, maxLength: long ? 600 : 140 };
  return (
    <label>
      {label}
      {long ? <textarea {...props} rows={2} /> : <input {...props} />}
    </label>
  );
}

export function CaseFile({ state: s, master, act }: { state: SessionState; master: boolean; act: Act }) {
  const session = s.session ?? 1;
  const [desk,setDesk]=useState('Grupo');
  return (
    <section className="case-file">
      <h2 className="visually-hidden">Dossiê · sessão {session}</h2>
      {s.pressure && (
        <p className="instrument" role="status">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="29" fill="var(--panel)" stroke="currentColor"/>
            <circle cx="32" cy="32" r="23" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="1 5.02"/>
            <path d="M32 39 29 32 32 11 35 32Z" fill="var(--hand, var(--metal))" transform={'rotate('+ (s.pressure.step*60-120) +' 32 32)'}/>
            <circle cx="32" cy="32" r="3" fill="currentColor"/>
          </svg>
          <span><small>{s.pressure.step===4?'Pressão máxima':'Pressão da cena'}</small>
          {s.pressure.label} · {s.pressure.step}/4</span> <progress aria-label="Pressão" max={4} value={s.pressure.step} />
        </p>
      )}
      {master && <div className="switch" role="group" aria-label="Área do dossiê">
        {['Grupo','Pistas privadas','Ritmo da mesa'].map(key=>
          <button key={key} aria-pressed={desk===key} onClick={()=>setDesk(key)}>{key}</button>)}
      </div>}
      <div className="grid2">
        <div hidden={desk!=='Grupo'} className="card paper">
          <header><h3><Icon name="eye"/>Pistas reveladas</h3>
            <Plate topic="dossie"/></header>
          {!s.clues?.length && <span className="muted">O mestre compartilha as pistas descobertas aqui.</span>}
          {s.clues?.map((c,i) => (
            <article className="dispatch" key={c.id}>
              <small><span aria-hidden="true">Nº {String(i+1).padStart(2,"0")} · </span>{c.origin}</small>
              <h4>{c.title}</h4>
              <Prose text={c.body} />
            </article>
          ))}
        </div>
        <div hidden={desk!=='Grupo'} className="card">
          <h3>Hipóteses do grupo</h3>
          {!s.theories?.length && <small className="muted">Qual detalhe ainda não se encaixa?</small>}
          {s.theories?.map((t) => <p key={t.id}>{t.body}</p>)}
          <Entry label="Propor hipótese" submit={(r) => act({ kind: 'case.theory', body: r('body') })}>
            <Field long name="body" label="O que pode explicar as pistas?" />
          </Entry>
        </div>
        {master && (
          <div hidden={desk!=='Pistas privadas'} className="card secret wide">
            <h3><Icon name="lock"/>Pistas privadas do mestre</h3>
            <Entry
              label="Guardar pista privada"
              submit={(r) => act({ kind: 'clue.draft', title: r('title'), origin: r('origin'), body: r('body') })}
            >
              <Field name="title" label="Título da pista" />
              <Field name="origin" label="Origem" />
              <Field long name="body" label="Texto da pista" />
            </Entry>
            {s.drafts?.map((d) => (
              <article key={d.id} className="dispatch">
                <small>{d.origin}</small>
                <h4>{d.title}</h4>
                <Prose text={d.body} />
                <details><summary>Editar pista privada</summary>
                  <Entry key={JSON.stringify(d)} reset={false} label="Salvar revisão" submit={r=>act({kind:'clue.edit',id:d.id,previous:d.body,title:r('title'),origin:r('origin'),body:r('body')})}>
                    <Field name="title" label="Novo título" value={d.title}/>
                    <Field name="origin" label="Nova origem" value={d.origin}/>
                    <Field long name="body" label="Texto revisto" value={d.body}/>
                  </Entry>
                </details>
                <button
                  onClick={() => {
                    if (confirm('Revelar a pista inteira ao grupo? A publicação é permanente.'))
                      void act({ kind: 'clue.reveal', id: d.id });
                  }}
                >
                  Revelar ao grupo
                </button>
              </article>
            ))}
          </div>
        )}
        {master && (
          <div hidden={desk!=='Ritmo da mesa'} className="card wide">
            <h3>Ritmo da mesa</h3>
            <Entry
              key={JSON.stringify(s.pressure)}
              label="Atualizar pressão"
              reset={false}
              submit={(r) => act({ kind: 'case.pressure', label: r('label'), step: Number(r('step')) })}
            >
              <Field name="label" label="O que acontece ao completar?" value={s.pressure?.label} />
              <label>
                Pressão de 0 a 4
                <input name="step" type="number" min={0} max={4} required defaultValue={s.pressure?.step ?? 0} />
              </label>
            </Entry>
            <p>Abra outra sessão apenas no próximo encontro. Cada ficha recebe no máximo uma marca por sessão.</p>
            <button
              className="ghost"
              onClick={() => {
                if (confirm('Começar a próxima sessão para toda a mesa?')) void act({ kind: 'case.next', session });
              }}
            >
              Iniciar sessão {session + 1}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export function Journal({
  c,
  items,
  master,
  canEdit,
  act,
  session,
}: {
  c: Character;
  items: Item[];
  master: boolean;
  canEdit: boolean;
  act: Act;
  session: number;
}) {
  const path = rules.paths.find((p) => p.name === c.pathway);
  if (!path) return null;
  const entries = c.journal ?? [];
  const marks = entries.filter((e) => e.reason);
  const prep = c.preparation;
  const lot = items.find((it) => it.id === prep?.itemId && it.updatedSeq === prep.itemSeq);
  const ready = marks.length === rules.marks && prep && lot && (!prep.ritual || prep.completed);
  const characterId = c.id;
  const expectedVersion = c.version;
  return (
    <section className="journal">
      {c.sequence === 8 && (
        <article className="dispatch">
          <h4>{path.eight.name} · Sequência 8</h4>
          <p>{path.eight.theme}</p>
          <strong>Regra da Mesa</strong>
          <p>{path.eight.power}</p>
          <p className="muted">{path.eight.limit}</p>
        </article>
      )}
      {(c.sequence === 9 || c.sequence === 8) && (
        <>
          <h4>{path.name} · Sequência 9</h4>
          <strong>{path.role}</strong>
          <p>{path.power}</p>
          <p className="muted">{path.limit}</p>
        </>
      )}
      <h4>
        Digestão da 9 · {marks.length}/{rules.marks}
      </h4>
      <small>Regra da Mesa · diário público</small>
      {entries.map((e) => (
        <article className="dispatch" key={e.id}>
          <small>
            Sessão {e.session} · {e.scene}
          </small>
          <p>{e.choice}</p>
          <strong>{e.principle}</strong>
          {e.reason ? (
            <p>Marca confirmada · {e.reason}</p>
          ) : marks.some((m) => m.session === e.session) ? (
            <p>Sessão já marcada</p>
          ) : master && c.sequence === 9 && marks.length < rules.marks ? (
            <Entry
              label="Confirmar marca"
              submit={(r) => act({ kind: 'acting.confirm', characterId, entryId: e.id, reason: r('reason') })}
            >
              <Field long name="reason" label="Como essa escolha testou o princípio de forma nova?" />
            </Entry>
          ) : (
            <p>Sem marca</p>
          )}
        </article>
      ))}
      {c.sequence === 9 && canEdit && marks.length < rules.marks && (
        <Entry
          label="Registrar atuação"
          submit={(r) =>
            act({
              kind: 'acting.record',
              characterId,
              session,
              scene: r('scene'),
              choice: r('choice'),
              principle: r('principle'),
            })
          }
        >
          <Field name="scene" label="Situação inédita" />
          <Field name="choice" label="O que fiz e o que mudou?" long />
          <Field name="principle" label="Que princípio do papel aprendi?" long />
        </Entry>
      )}
      {prep && (
        <p>
          Fórmula verificada · {prep.formula}
          <br />
          Lote · {prep.itemName} ({c.sequence === 8 ? 'consumido' : lot ? 'reunido' : 'revisar inventário'})<br />
          {prep.ritual ? 'Rito · ' + prep.ritual + (prep.completed ? ' concluído' : ' pendente') : 'Sem rito exigido'}
        </p>
      )}
      {c.sequence === 9 && !prep && <p>Faltam a fórmula verificada e o lote de componentes.</p>}
      {master && c.sequence === 9 && (
        <>
          <p>
            Conceda um item raro representando o lote completo no inventário acima. Custos e rito são decisões de mesa.
          </p>
          <Entry
            key={JSON.stringify(prep)}
            label="Verificar preparo"
            reset={false}
            submit={(r) => {
              const it = items.find((i) => i.id === r('item'))!;
              return act({
                kind: 'potion.prepare',
                characterId,
                expectedVersion,
                formula: r('formula'),
                itemId: it.id,
                itemSeq: it.updatedSeq,
                ritual: r('ritual') || null,
                completed: !!r('completed'),
              });
            }}
          >
            <Field name="formula" label="Fonte da fórmula verificada" value={prep?.formula} />
            <label>
              Lote de componentes
              <select required name="item" defaultValue={lot?.id ?? ''}>
                <option value="">Escolha o lote raro</option>
                {items
                  .filter((it) => it.rarity === 'rare')
                  .map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} ×{it.quantity}
                    </option>
                  ))}
              </select>
            </label>
            <Field name="ritual" label="Rito, somente se exigido" optional value={prep?.ritual ?? ''} />
            <label>
              <input type="checkbox" name="completed" defaultChecked={prep?.completed} /> Rito concluído
            </label>
          </Entry>
          <button
            disabled={!ready}
            onClick={() => {
              if (confirm('Consumir uma unidade de ' + lot?.name + ' e avançar para a Sequência 8?'))
                void act({ kind: 'potion.advance', characterId, expectedVersion });
            }}
          >
            Consumir lote e avançar para 8
          </button>
        </>
      )}
    </section>
  );
}
