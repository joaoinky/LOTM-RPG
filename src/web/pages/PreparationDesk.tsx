import { Prose } from '../Prose';
import { useState } from 'react';
import { Workshop, Routes } from './Workshop';
import type { Plan, SessionState } from '../../shared/state';
import type { AckMessage, ActionInput } from '../../shared/protocol';
import { Entry, Field } from './Case';

export function PublicScene({ scene: c }: { scene: Plan['scene'] }) {
  return (
    <article>
      <h2>{c.place}</h2>
      <Prose text={c.situation} scene />
      <p>
        <strong>Sabemos que </strong>
        {c.known}
      </p>
      <blockquote>
        <strong>Decisão em aberto · </strong>
        {c.decision}
      </blockquote>
      <p>
        <strong>Em risco · </strong>
        {c.risk}
      </p>
      <p>
        <strong>Por onde começar · </strong>
        {c.next}
      </p>
    </article>
  );
}

export function PreparationDesk({
  s,
  act,
  root,
}: {
  s: SessionState;
  act: (a: ActionInput) => Promise<AckMessage>;
  root: string;
}) {
  const plan = s.plan,
    scene = plan?.scene;
  const [tool, choose] = useState('Roteiro');
  const [count, setCount] = useState(0);
  const total = Math.max(count, plan?.essentials?.length ?? 1);
  const published = scene && JSON.stringify(s.scene) === JSON.stringify(scene);
  return (
    <section className="card planning">
      <label>
        Oficina do mestre
        <select value={tool} onChange={(e) => choose(e.target.value)}>
          {['Roteiro', 'Ensaio', 'Improviso', 'Biblioteca', 'Encerramento', 'Copiloto'].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <div hidden={tool !== 'Roteiro'}>
        <small>Somente mestre · {published ? 'Cena em jogo' : 'Preparação'}</small>
        <h2>{plan ? 'Roteiro · revisão ' + plan.revision : 'Primeira cena'}</h2>
        {!s.seq && <button onClick={() => void act({ kind: 'pilot.load' })}>Preparar O Turno das 00h13</button>}
        <p>
          Guarde o roteiro. Reveja as pistas no <a href={root + '/dossie'}>Dossiê</a>. Publique quando o grupo
          estiver pronto.
        </p>
        <details key={plan?.revision ?? 0}>
          <summary>{plan ? 'Revisar roteiro e bastidores' : 'Escrever cena em branco'}</summary>
          <Entry
            label="Guardar roteiro privado"
            reset={false}
            submit={(r) =>
              act({
                kind: 'plan.save',
                plan: {
                  suspects: r('suspects'),
                  essentials: Array.from({ length: total }, (_, i) => ({
                    finding: r('finding' + i),
                    routes: r('routes' + i),
                  })).filter((row) => row.finding),
                  revision: (plan?.revision ?? 0) + 1,
                  truth: r('truth'),
                  route: r('route'),
                  ending: r('ending'),
                  scene: {
                    place: r('place'),
                    situation: r('situation'),
                    known: r('known'),
                    decision: r('decision'),
                    risk: r('risk'),
                    next: r('next'),
                  },
                },
              })
            }
          >
            <h3>1 · O que aconteceu?</h3>
            <p>Comece com algo estranho e observável. Explique a causa só nos bastidores.</p>
            <Field name="place" label="Local da cena" value={scene?.place} />
            <Field long name="situation" label="Situação" value={scene?.situation} />
            <h3>2 · Bastidores privados</h3>
            <Field long name="truth" label="Verdade privada" value={plan?.truth} />
            <Field long optional name="suspects" label="Suspeitos e motivos · opcional" value={plan?.suspects} />
            <p>
              Para cada descoberta indispensável, liste caminhos independentes. Guarde as provas para revelar no
              Dossiê.
            </p>
            {Array.from({ length: total }, (_, i) => (
              <Routes key={i} index={i} row={plan?.essentials?.[i]} />
            ))}
            {total < 12 && (
              <button type="button" onClick={() => setCount(total + 1)}>
                Outra descoberta
              </button>
            )}
            <Field long name="route" label="Rotas e ritmo" value={plan?.route} />
            <Field long name="ending" label="Custos e desfechos possíveis" value={plan?.ending} />
            <h3>3 · Decisão pública</h3>
            <p>Estes campos se juntam ao local e à situação. Leia a prévia antes de publicar.</p>
            <Field long name="known" label="Fatos conhecidos" value={scene?.known} />
            <Field long name="decision" label="Decisão aberta" value={scene?.decision} />
            <Field long name="risk" label="O que está em risco" value={scene?.risk} />
            <Field long name="next" label="Próximos passos" value={scene?.next} />
          </Entry>
        </details>
        {plan && !published && (
          <div className="dispatch">
            <small>Prévia salva · estes seis campos entrarão no histórico público</small>
            <PublicScene scene={plan.scene} />
            <button
              onClick={() => {
                if (confirm('Publicar a prévia salva para todos?'))
                  void act({ kind: 'scene.publish', revision: plan.revision });
              }}
            >
              Publicar cena no grupo
            </button>
          </div>
        )}
        {published && <a href={root + '/cena'}>Voltar à cena publicada</a>}
        <p>
          <a href={root + '/painel/guia/prompt'}>Consultar IA por conta própria</a> · copie apenas o necessário.
          Nada é enviado automaticamente.
        </p>
      </div>
      <Workshop tool={tool} s={s} act={act} root={root} />
    </section>
  );
}
