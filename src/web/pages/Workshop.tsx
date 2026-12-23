import {useEffect,useState} from 'react';
import type {Plan,SessionState} from '../../shared/state';
import type {AckMessage,ActionInput} from '../../shared/protocol';
import {api} from '../api';
import {Entry,Field} from './Case';
import {ScenePrint} from './ScenePrint';
import {Copilot} from './Copilot';

type Toolkit=typeof import('../../worker/toolkit.json');
type Props={s:SessionState;act:(a:ActionInput)=>Promise<AckMessage>;root:string};

export function Routes({row,index}:{row?:{finding:string;routes:string};index:number}){
  const [finding,setFinding]=useState(row?.finding??'');
  const [routes,setRoutes]=useState(row?.routes??'');
  const count=new Set(routes.split('\n').map(r=>r.trim().toLowerCase().replace(/\s+/g,' ')).filter(Boolean)).size;
  return <div className="dispatch">
    <label>Descoberta essencial {index+1}<input name={'finding'+index} maxLength={140} required={!!routes.trim()} value={finding} onChange={e=>setFinding(e.target.value)}/></label>
    <label>Rotas de evidência {index+1} · uma por linha<textarea name={'routes'+index} rows={3} maxLength={600} value={routes} onChange={e=>setRoutes(e.target.value)}/></label>
    {finding.trim() && <p role="status">{count<2?'Risco de bloqueio · inclua outra fonte, como uma testemunha ou um vestígio.':count+' rotas listadas. Elas funcionam separadamente?'}</p>}
  </div>;
}

// Sem cliente, callback de escrita ou referência a estruturas mutáveis da campanha.
function Rehearsal({decision,risk,cards}:{decision:string;risk:string;cards:string[]}){
  const [index,select]=useState(0);
  const [step,go]=useState(0);
  const [log,setLog]=useState<string[]>([]);
  const scenes=[
    ['O grupo examina a fonte certa.','Revelar a pista','Exigir teste para achar','A investigação adequada entrega o essencial. Mostre a evidência e pergunte o que ela muda.'],
    ['Uma pessoa quer agir depressa sem ser vista.','Pedir teste de exposição','Ocultar toda a pista','Anuncie o risco antes. Um teste opcional decide tempo ou exposição. Preserve o acesso à pista.'],
    ['O grupo já decidiu como agir.','Avançar a cena','Esperar a resposta ideal','Descreva o efeito da decisão, registre a consequência e abra uma nova pergunta.']
  ];
  const current=scenes[step];
  return <article>
    <h3>Ensaio solo</h3><p>Simulação local. Nada altera a mesa. Use o roteiro salvo ou pratique com o exemplo.</p>
    <p>{decision}</p>
    {!step && <label>Fonte investigada<select value={index} onChange={e=>select(Number(e.target.value))}>
      {cards.map((c,i)=><option key={i} value={i}>{c.split(' · ')[0]}</option>)}
    </select></label>}
    {log.map((line,i)=><p className="dispatch" key={i}>{line}</p>)}
    {current?<><strong>{current[0]}</strong><div className="actions">
      {[step===1?2:1,step===1?1:2].map(i=><button key={i} onClick={()=>{
        setLog([...log,current[i]+' — '+(i===2?'Experimente outra abordagem. ':'')+current[3]+' '+(step===0?cards[index]:step===1?risk:'')]);
        go(step+1);
      }}>{current[i]}</button>)}
    </div></>:<p>Ensaio encerrado. O que ficou em aberto? Faça essa pergunta ao grupo quando for jogar.</p>}
    <button onClick={()=>{go(0);setLog([]);}}>Recomeçar ensaio</button>
  </article>;
}

function Kit({data,library,act}:{data:Toolkit;library:boolean;act:Props['act']}){
  const [i,select]=useState(0);
  const [angle,choose]=useState('Pessoa');
  const r=data.regions[i],scene=data.scenes[i];
  const options=library?data.scenes.map(x=>x.type+' · '+x.title):data.regions.map(x=>x.name);
  const angles:Record<string,string>={'Pessoa':r?.npc,'Rumor':r?.rumor,'Complicação':r?.block,'Reação de facção':r?.reaction};
  const draft=library?[scene.title,scene.opening,scene.choice,scene.secret,scene.turn].join('\n'):angles[angle];
  const [saved,say]=useState('');
  return <article>
    <h3>{library?'Cenas modulares':'Kit de improvisação'}</h3>
    <small>Ficção original da Mesa · somente mestre</small>
    <label>{library?'Módulo':'Região e situação'}<select value={i} onChange={e=>{select(Number(e.target.value));say('');}}>
      {options.map((x,k)=><option value={k} key={x}>{x}</option>)}
    </select></label>
    {library?<><ScenePrint art={scene.art}/><p>{scene.opening}</p><strong>{scene.choice}</strong>
      <p>Segredo · {scene.secret}</p><p>Se demorarem · {scene.turn}</p></>:
      <label>Preciso de<select value={angle} onChange={e=>{choose(e.target.value);say('');}}>
        {Object.keys(angles).map(x=><option key={x}>{x}</option>)}
      </select></label>}
    <Entry key={draft} label="Guardar como nota secreta" reset={false} submit={async read=>{
      const ack=await act({kind:'master.note',body:read('note')});
      if(ack.status!=='rejected')say('Confira em Notas secretas. Nada foi publicado.');
      return ack;
    }}>
      <Field long name="note" label="Adapte antes de guardar" value={draft}/>
    </Entry>
    <p role="status">{saved}</p>
  </article>;
}

export function RecapCard({s}:{s:SessionState}){
  if(!s.recaps?.length)return null;
  return <details>
    <summary>Retomar · {s.recaps[0].resume}</summary>
    {s.recaps.map(r=><article className="dispatch" key={r.session}>
      <strong>Sessão {r.session} · {r.summary}</strong>
      <p>Em aberto · {r.open}</p><p>Progresso · {r.progress}</p>{r!==s.recaps?.[0] && <p>Retomar · {r.resume}</p>}
    </article>)}
  </details>;
}

function Closing({s,act,root}:Props){
  const session=s.session??1;
  const previous=s.recaps?.find(r=>r.session===session);
  return <article>
    <h3>Fechar a sessão {session}</h3>
    <p>Reveja com o grupo. Registre segredos separadamente nas Notas secretas.</p>
    <details><summary>Revisar fatos, compromissos e fichas</summary>
      {s.log.slice(-5).map(l=><p key={l.id}>{l.body}</p>)}
      {s.dispatches?.map(d=>d.promise&&!d.promise.resolution&&<p key={d.id}>{d.alias} · {d.promise.terms} · sessão {d.promise.due}</p>)}
      {Object.values(s.characters).map(c=><p key={c.id}>{c.name} · {c.career?.gains?.filter(g=>g.session===session).map(g=>g.gain).join(', ')}
        {c.career?.pending?' · proposta pendente':''} {c.journal?.some(e=>e.session===session&&e.reason)?' · marca confirmada':''} {c.career?.condition?.name}</p>)}
    </details>
    <Entry key={session+'-'+previous?.revision} label="Revisar e publicar resumo" reset={false} submit={r=>{
      const recap={session,revision:(previous?.revision??0)+1,summary:r('summary'),open:r('open'),progress:r('progress'),resume:r('resume')};
      if(confirm(['Publicar no histórico do grupo?',recap.summary,recap.open,recap.progress,recap.resume].join('\n\n')))
        return act({kind:'session.recap',recap});
      return Promise.resolve({v:1,type:'ack',actionId:'',status:'rejected',message:'Resumo não publicado.'});
    }}>
      <Field long name="summary" label="Resumo público" value={previous?.summary}/>
      <Field long name="open" label="Pendências e dívidas públicas" value={previous?.open}/>
      <Field long name="progress" label="Aprendizados e progresso" value={previous?.progress}/>
      <Field long name="resume" label="Primeira pergunta da volta" value={previous?.resume}/>
    </Entry>
    {previous && <p>Resumo publicado na Cena. Revisões anteriores permanecem no histórico. No próximo encontro abra <a href={root+'/dossie'}>Dossiê → Ritmo da mesa</a> para iniciar outra sessão.</p>}
  </article>;
}

export function Workshop({tool,s,act,root}:Props & {tool:string}){
  const [data,setData]=useState<Toolkit>();
  const [error,fail]=useState(false);
  const [retry,attempt]=useState(0);
  const kit=tool==='Biblioteca'||tool==='Improviso';
  useEffect(()=>{
    if(!kit||data)return;
    let live=true;
    fail(false);
    api<Toolkit>('/api/campaigns/'+s.campaignId+'/toolkit').then(x=>{if(live)setData(x);}).catch(()=>{if(live)fail(true);});
    return ()=>{live=false;};
  },[kit,s.campaignId,data,retry]);
  if(kit)return data?<Kit key={tool} data={data} library={tool==='Biblioteca'} act={act}/>:error?<button onClick={()=>attempt(retry+1)}>Tentar abrir novamente</button>:<p>Consultando oficina…</p>;
  if(tool==='Ensaio')return <Rehearsal decision={s.plan?.scene.decision??'Como conferir o horário de chegada?'} risk={s.plan?.scene.risk??'O vigia passa no corredor.'} cards={s.drafts?.length?s.drafts.map(c=>c.origin+' · '+c.body):['Arquivo · Duas assinaturas têm o mesmo horário.']}/>;
  if(tool==='Encerramento')return <Closing s={s} root={root} act={act}/>;
  if(tool==='Copiloto')return <Copilot s={s} root={root}/>;
  return null;
}
