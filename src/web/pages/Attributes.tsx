import {useState} from 'react';
import type {Character} from '../../shared/state';
import type {ActionInput,AckMessage} from '../../shared/protocol';
import {human,initial,statNames,remaining,validInitial} from '../../shared/human';
import {Entry,Field} from './Case';

type Scores=Record<string,number>;
const hints:Record<string,string>=human.attributes;
export function Allocation({values,change}:{values:Scores;change:(values:Scores)=>void}){
  const left=remaining(values);
  return <div className="distribution">
    <p role="status">{left} de {human.budget} pontos disponíveis · base {human.base} · máximo inicial {human.initialMax}</p>
    {statNames.map(name=><div key={name}>
      <label>{name}
        <select value={values[name]} onChange={e=>change({...values,[name]:Number(e.target.value)})}>
          {[1,2,3].map(n=><option key={n} disabled={n>values[name]+left}>{n}</option>)}
        </select>
      </label>
      <small>{hints[name]}</small>
    </div>)}
    <button type="button" onClick={()=>change(initial(2))}>Equilibrar em 2</button>
    <button type="button" onClick={()=>change(initial())}>Recomeçar distribuição</button>
  </div>;
}

export function Approaches({c}:{c:Character}){
  if(!c.assigned)return <p>Escolha uma abordagem. Distribua seus pontos em Fichas quando estiver pronto.</p>;
  return <article>
    <strong>Abordagens em destaque</strong>
    {statNames.slice().sort((a,b)=>c.attributes[b]-c.attributes[a]).filter(k=>c.attributes[k]===Math.max(...Object.values(c.attributes))).map(name=>
      <p key={name}>{name} {c.attributes[name]} · {hints[name]}</p>)}
    <small>Use como referência narrativa. Combine o risco antes de agir. Uma pista essencial continua acessível.</small>
  </article>;
}

export function Development({c,control,master,act}:{c:Character;control:boolean;master:boolean;act:(a:ActionInput)=>Promise<AckMessage>}){
  const [values,change]=useState(initial);
  const target={characterId:c.id,expectedVersion:c.version};
  const history=c.career?.growth??[],earned=c.career?.gains?.length??0;
  const ready=earned>=(history.length+1)*human.gainsPerAttribute;
  if(!c.assigned)return control?<details>
    <summary>Distribuir atributos · {human.budget} pontos</summary>
    {!!Object.keys(c.attributes).length && <p>Os números da ficha anterior serão preservados no histórico.</p>}
    <Allocation values={values} change={change}/>
    <button disabled={!validInitial(values)} onClick={()=>{
      if(confirm('Confirmar a distribuição inicial? Ela só poderá crescer por marcos de formação.'))
        void act({kind:'attributes.assign',...target,attributes:values});
    }}>Confirmar atributos</button>
  </details>:<small>Distribuição inicial pendente</small>;
  return <details>
    <summary>{ready?'Revisar marco de atributo':'Evolução de atributos'}</summary>
    <p>Cada {human.gainsPerAttribute} conquistas de formação permitem ao mestre reconhecer uma mudança duradoura. Justifique com cenas diferentes.</p>
    {history.map((h,i)=><p key={i}>Sessão {h.session} · {h.attribute} +1 · {h.reason}</p>)}
    {c.career?.legacy && <p>Registro anterior · {Object.entries(c.career.legacy).map(([k,v])=>k+' '+v).join(' · ')}</p>}
    {ready && master && <Entry label="Reconhecer evolução" submit={r=>act({kind:'attributes.grow',...target,attribute:r('attribute'),reason:r('reason')})}>
      <label>Atributo que mudou<select name="attribute" required><option value="">Escolha com a pessoa</option>{statNames.map(k=><option key={k}>{k}</option>)}</select></label>
      <Field long name="reason" label="Evidências de mudança ao longo do arco"/>
    </Entry>}
  </details>;
}
