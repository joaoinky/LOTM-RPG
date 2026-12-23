import type {Plan,SessionState} from '../../shared/state';
import type {AckMessage,ActionInput} from '../../shared/protocol';
import {Entry,Field} from './Case';

export function PublicScene({scene:c}:{scene:Plan['scene']}){
  return <article>
    <h2>{c.place}</h2><p>{c.situation}</p>
    <p><strong>Sabemos que </strong>{c.known}</p>
    <blockquote>{c.decision}</blockquote>
    <p><strong>Em risco · </strong>{c.risk}</p>
    <p><strong>Por onde começar · </strong>{c.next}</p>
  </article>;
}

export function PreparationDesk({s,act,root}:{s:SessionState;act:(a:ActionInput)=>Promise<AckMessage>;root:string}){
  const plan=s.plan,scene=plan?.scene;
  const published=scene && JSON.stringify(s.scene)===JSON.stringify(scene);
  return <section className="card planning">
    <small>Somente mestre · {published?'Cena em jogo':'Preparação'}</small>
    <h2>{plan?'Roteiro · revisão '+plan.revision:'Primeira cena'}</h2>
    {!s.seq && <button onClick={()=>void act({kind:'pilot.load'})}>Preparar O Turno das 00h13</button>}
    <p>Guarde o roteiro. Reveja as pistas no <a href={root+'/dossie'}>Dossiê</a>. Publique quando o grupo estiver pronto.</p>
    <details key={plan?.revision??0}>
      <summary>{plan?'Revisar roteiro e bastidores':'Escrever cena em branco'}</summary>
      <Entry label="Guardar roteiro privado" reset={false} submit={r=>act({kind:'plan.save',plan:{
        revision:(plan?.revision??0)+1,truth:r('truth'),route:r('route'),ending:r('ending'),
        scene:{place:r('place'),situation:r('situation'),known:r('known'),decision:r('decision'),risk:r('risk'),next:r('next')}
      }})}>
        <h3>Bastidores · privados</h3>
        <Field long name="truth" label="Verdade privada" value={plan?.truth}/>
        <Field long name="route" label="Rotas e ritmo" value={plan?.route}/>
        <Field long name="ending" label="Custos e desfechos possíveis" value={plan?.ending}/>
        <h3>Texto para o grupo</h3>
        <Field name="place" label="Local da cena" value={scene?.place}/>
        <Field long name="situation" label="Situação" value={scene?.situation}/>
        <Field long name="known" label="Fatos conhecidos" value={scene?.known}/>
        <Field long name="decision" label="Decisão aberta" value={scene?.decision}/>
        <Field long name="risk" label="O que está em risco" value={scene?.risk}/>
        <Field long name="next" label="Próximos passos" value={scene?.next}/>
      </Entry>
    </details>
    {plan && !published && <div className="dispatch">
      <small>Prévia salva · estes seis campos entrarão no histórico público</small>
      <PublicScene scene={plan.scene}/>
      <button onClick={()=>{if(confirm('Publicar a prévia salva para todos?'))void act({kind:'scene.publish',revision:plan.revision});}}>Publicar cena no grupo</button>
    </div>}
    {published && <a href={root+'/cena'}>Voltar à cena publicada</a>}
    <p><a href={root+'/painel/guia/prompt'}>Consultar IA por conta própria</a> · copie apenas o necessário. Nada é enviado automaticamente.</p>
  </section>;
}
