import {Approaches} from './Attributes';
import type {Character} from '../../shared/state';
import type {AckMessage,ActionInput} from '../../shared/protocol';
import rules from '../../shared/rules.json';
import {Entry,Field} from './Case';

const benefits={
  'Perícia':['Reconstrua uma etapa do processo e peça um detalhe verificável.','Mostre a um aliado como repetir o exame sem nova exposição.','Reúna duas fontes e peça ao mestre uma contradição que possa verificar em campo.'],
  'Influência':['Consiga uma apresentação a uma fonte da sua rede.','Organize uma audiência restrita para o grupo. Declare a dívida.','Convoque sua rede para proteger uma testemunha. Combine a obrigação assumida.'],
  'Equipamento':['Obtenha uso temporário da ferramenta conquistada.','Equipe também um aliado ou monte uma estação de trabalho.','Adapte a ferramenta a uma emergência e escolha o reparo que ficará pendente.']
};
type Track=keyof typeof benefits;
const tracks=rules.human.tracks as Track[];

function Abilities({c}:{c:Character}){
  const p=c.career?.profile,gains=c.career?.gains??[];
  if(!p)return <p>Compare horários, entreviste uma testemunha ou siga um vestígio. Combine sua formação com o mestre.</p>;
  return <>
    <h3>{p.job} · {p.specialty}</h3>
    <p>Na sua especialidade, reconheça o padrão normal e peça uma divergência observável. Isso não identifica o culpado.</p>
    <p>Peça orientação a {p.bond} ou use {p.resource} no trabalho comum.</p>
    {tracks.map(t=>{
      const earned=gains.filter(g=>g.track===t);
      return <article className="dispatch" key={t}>
        <strong>{t} · {rules.human.grades[earned.length]}</strong>
        {earned.map((g,i)=><p key={g.session}>{g.gain} · {benefits[t][i]} Limite — {g.cost}</p>)}
      </article>;
    })}
  </>;
}

export function Options({c,root,select}:{c?:Character;root:string;select:(id:string)=>void}){
  if(!c)return null;
  const path=rules.paths.find(p=>p.name===c.pathway);
  return <details>
    <summary>Como agir com {c.name}</summary>
    {c.career?.condition && <p>Saída — {c.career.condition.exit}</p>}
    <Approaches c={c}/>
    <Abilities c={c}/>
    {path && [path,...(c.sequence===8?[path.eight]:[])].map(p=><p key={p.name}><strong>{p.name}</strong> · {p.power} {p.limit}</p>)}
    <a onClick={()=>select(c.id)} href={root+'/fichas'}>Abrir ficha</a>
  </details>;
}

export function CareerPanel({c,master,control,act,session}:{c:Character;master:boolean;control:boolean;act:(a:ActionInput)=>Promise<AckMessage>;session:number}){
  const career=c.career,p=career?.profile,pending=career?.pending,gains=career?.gains??[],condition=career?.condition;
  const target={characterId:c.id,expectedVersion:c.version};
  const available=tracks.filter(t=>gains.filter(g=>g.track===t).length<rules.human.gradesPerTrack);
  return <section>
    <small>Formação humana · regra da Mesa</small>
    <Abilities c={c}/>
    {master && <details key={JSON.stringify(p)} open={!p}>
      <summary>{p?'Editar formação':'Combinar formação inicial'}</summary>
      <p>Uma escriturária ferroviária distingue uma baixa comum de uma escala adulterada.</p>
      <Entry label="Registrar formação" reset={false} submit={r=>act({kind:'career.start',...target,profile:{
        job:r('job'),specialty:r('specialty'),bond:r('bond'),resource:r('resource')
      }})}>
        <Field name="job" label="Ofício" value={p?.job}/>
        <Field name="specialty" label="Talento ou especialidade" value={p?.specialty}/>
        <Field name="bond" label="Vínculo público" value={p?.bond}/>
        <Field name="resource" label="Recurso cotidiano" value={p?.resource}/>
      </Entry>
    </details>}
    {pending?<article className="dispatch">
      <h4>Proposta · {pending.track} · {pending.gain}</h4>
      <p>{rules.human.grades[gains.filter(g=>g.track===pending.track).length+1]} · {benefits[pending.track][gains.filter(g=>g.track===pending.track).length]}</p>
       {pending.study && <p>Treino · {pending.study.goal} — {pending.study.practice}</p>}
      <p>{pending.proof}</p><p>Custo · {pending.cost}</p>
      {master?<Entry label="Registrar decisão" submit={r=>act({kind:'career.review',...target,approve:r('decision')==='yes',reason:r('reason')})}>
        <label>Decisão da formação<select name="decision" required>
          <option value="">Avalie se houve uma escolha nova</option>
          <option value="yes">Reconhecer conquista</option><option value="no">Pedir revisão</option>
        </select></label>
        <Field long name="reason" label="Motivo da decisão"/>
      </Entry>:<small>Aguardando decisão do mestre</small>}
    </article>:control && p && <>
      {career?.feedback && <p>Revisar · {career.feedback}</p>}
      {available.length>0 && <details key={JSON.stringify(career?.study)??'treino'}>
        <summary>{career?.study?'Treino em curso · '+career.study.goal:'Planejar treino'}</summary>
        <Entry label="Guardar treino" reset={false} submit={r=>act({kind:'career.study',...target,study:{goal:r('goal'),practice:r('practice')}})}>
          <Field name="goal" label="Competência a desenvolver" value={career?.study?.goal}/>
          <Field long name="practice" label="Oportunidade real, prática e orientação" value={career?.study?.practice}/>
        </Entry>
        {career?.study && <button onClick={()=>void act({kind:'career.study',...target,study:null})}>Cancelar treino</button>}
      </details>}
      {career?.study && <p>Mostre {career.study.goal} em situação nova. Relate a evidência na proposta abaixo.</p>}
      {!available.length?<p>Formação completa. Continue usando suas conquistas em cena.</p>:gains.some(g=>g.session===session)?
        <p>Conquista reconhecida nesta sessão.</p>:!career?.study?<p>Escolha uma competência e registre uma oportunidade de treino para progredir.</p>:
        <details><summary>Propor avanço por feito ou treino</summary>
          {available.map(t=><p key={t}><strong>{t} → {rules.human.grades[gains.filter(g=>g.track===t).length+1]}</strong> · {benefits[t][gains.filter(g=>g.track===t).length]}</p>)}
          <Entry label="Propor conquista" submit={r=>act({kind:'career.propose',...target,track:r('track') as Track,
            proof:r('proof'),gain:r('gain'),cost:r('cost')})}>
            <label>Área de desenvolvimento<select name="track">{available.map(t=><option key={t}>{t}</option>)}</select></label>
            <Field long name="proof" label={career?.study?'Demonstração nova e evidência':'Feito, treino ou decisão e evidência'}/>
            <Field name="gain" label="Nova conquista mundana"/>
            <Field name="cost" label="Custo ou limite concreto"/>
          </Entry>
        </details>}
    </>}
    {!!gains.length && <details><summary>Histórico de conquistas</summary>
      {gains.map(g=><p key={g.session}>Sessão {g.session} · {g.gain} — {g.study && g.study.goal+' · '+g.study.practice+' · '}{g.proof} · {g.reason}</p>)}
    </details>}
    {master && <details key={JSON.stringify(condition)??'livre'}>
      <summary>Condição narrativa</summary>
      {condition?<button onClick={()=>void act({kind:'career.condition',...target,condition:null})}>Confirmar saída da condição</button>:
        <Entry label="Aplicar condição" submit={r=>act({kind:'career.condition',...target,condition:{name:r('label'),effect:r('effect'),exit:r('exit')}})}>
          <Field name="label" label="Condição pública"/><Field name="effect" label="Efeito na cena"/><Field name="exit" label="Como sair da condição"/>
        </Entry>}
    </details>}
    <small>Uma conquista por sessão. Treino não dá poderes, componentes ou artefatos. Mantenha as pistas essenciais acessíveis por outras rotas.</small>
  </section>;
}
