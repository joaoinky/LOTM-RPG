import {Plate, Icon} from '../Print';
import { useState, type ReactNode } from 'react';
import type { ActionInput, AckMessage } from '../../shared/protocol';
import type { Dispatch, Faction, SessionState } from '../../shared/state';
import { api } from '../api';

type Card = (typeof import('../../worker/factions.json'))[number];
type Act = (action: ActionInput) => Promise<AckMessage>;
type Props = { state: SessionState; master: boolean; act: Act };
type Read = (name: string) => string;

function Order({ act, build, children, label, done }: {
  act: Act; build:(read:Read)=>ActionInput; children:ReactNode; label:string; done?:()=>void
}) {
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  return <form className="case-form" onSubmit={async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const data=new FormData(form);
    setBusy(true);
    setStatus('');
    try {
      const ack=await act(build(key=>String(data.get(key)??'').trim()));
      if(ack.status==='rejected') return setStatus(ack.message??'Recusado');
      form.reset();
      setStatus('Registrado');
      done?.();
    } catch { setStatus('Confira a conexão e o histórico antes de repetir.'); }
    finally { setBusy(false); }
  }}>
    {children}
    <button disabled={busy}>{label}</button>
    <span role="status">{status}</span>
  </form>;
}

function Field({name,title,value,short=false}:{name:string;title:string;value?:string;short?:boolean}) {
  const props={name,required:true,defaultValue:value};
  return <label>{title}{short?<input {...props} maxLength={140}/>:<textarea {...props} maxLength={600}/>}</label>;
}

function Desk({state,act}:Props) {
  const [cards,setCards]=useState<Card[]>();
  const [error,setError]=useState(false);
  const [late,setLate]=useState(false);
  const [region,setRegion]=useState('Tingen');
  const [source,setSource]=useState('');
  const [active,setActive]=useState('');
  const [draftClock,setClock]=useState<number>();
  const choices=cards?.filter(c=>(late||c.period==='Início') && (!region||c.region===region));
  const card=choices?.find(c=>c.name===source);
  const f=state.factions?.find(row=>row.id===active);
  const clock=draftClock??f?.clock??0;
  const template=f??card;
  const hint=cards?.find(c=>c.name===template?.name);
  return <div className="card secret case-form">
    <h3>Nos bastidores · só mestre</h3>
    <label>Facção em cena<select value={active} onChange={e=>{
      setActive(e.target.value);
      setClock(undefined);
    }}>
      <option value="">+ Ativar ou criar</option>
      {state.factions?.map(row=><option key={row.id} value={row.id}>{row.name} · {row.clock}/4</option>)}
    </select></label>
    {!cards && <button onClick={async()=>{
      setError(false);
      try { setCards(await api<Card[]>('/api/campaigns/'+state.campaignId+'/factions')); }
      catch { setError(true); }
    }}>Consultar facções do Livro 1</button>}
    {error && <span role="alert">Catálogo indisponível. Tente novamente.</span>}
    {!f && cards && <>
      <label><input type="checkbox" checked={late} onChange={e=>{
        setLate(e.target.checked);setRegion(e.target.checked?'':'Tingen');setSource('');
      }}/>Incluir arcos posteriores · spoilers do Livro 1</label>
      <label>Região sugerida<select value={region} onChange={e=>{setRegion(e.target.value);setSource('');}}>
        <option value="Tingen">Tingen</option>
        {late && ['','Loen','Backlund','Transregional'].map(x=><option key={x} value={x}>{x||'Todas'}</option>)}
      </select></label>
      <label>Modelo de facção<select value={source} onChange={e=>{setClock(undefined);setSource(e.target.value);}}>
        <option value="">Criação da mesa</option>
        {choices?.map(c=><option key={c.name}>{c.name}</option>)}
      </select></label>
    </>}
    {hint && (late || hint.period==='Início') && <article className="dispatch">
      <strong>{hint.type} · {hint.alias}</strong>
      <p>{hint.evidence} no <a href={hint.url} target="_blank" rel="noreferrer">cap. {hint.chapter}</a> · tradução de trabalho. O link pode revelar a trama.</p>
      <p>Adaptação · {hint.offer}. Preço sugerido — {hint.cost}.</p>
    </article>}
    <small>Objetivos, vínculos, época e operações são propostas de mesa. Revise cada mudança de pressão após uma decisão.</small>
    <Order key={f?f.id+':'+f.revision:source} act={act} label={f?'Registrar reação':'Ativar em segredo'}
      done={()=>{setSource('');setClock(undefined);setActive('');}}
      build={r=>({kind:'faction.move',id:f?.id,revision:f?.revision??0,name:r('name'),objective:r('objective'),
        ties:r('ties'),pressure:r('pressure'),clock,relation:r('relation') as Faction['relation'],move:r('move'),reason:r('reason')})}>
      <Field short name="name" title="Nome interno" value={template?.name}/>
      <Field name="objective" title="Objetivo" value={template?.objective}/>
      <Field name="ties" title="Vínculos e interesses" value={template?.ties}/>
      <label>Relação com o grupo<select name="relation" defaultValue={f?.relation}>
        {['Desconhecida','Aliada','Em dívida','Cautelosa','Hostil'].map(x=><option key={x}>{x}</option>)}
      </select></label>
      <Field short name="pressure" title="O que acontece ao completar?" value={template?.pressure}/>
      <label>Pressão da facção<select value={clock} onChange={e=>setClock(Number(e.target.value))}>
        {[0,1,2,3,4].map(n=><option key={n} value={n}>{'●'.repeat(n)+'○'.repeat(4-n)} · {n}/4</option>)}
      </select></label>
      {clock===4 && <strong>Decida a nova cena. Nada será publicado automaticamente.</strong>}
      <Field name="move" title="Movimento privado"/>
      <Field name="reason" title="Motivo da reação"/>
    </Order>
    {f && <>
      <h4>Memória da facção</h4>
      <small>Mensagens no mural usam nomes de cobertura. Depois de publicar, negocie no mural e registre aqui a resposta da instituição.</small>
      {state.moves?.filter(m=>m.id===f.id).map(m=><article className="dispatch" key={m.revision}>
        <strong>{m.relation} · {m.clock}/4</strong><p>{m.move}</p>Motivo — {m.reason}
      </article>)}
      <Publish act={act} faction={f} key={f.id+":"+f.revision}/>
    </>}
  </div>;
}

function Publish({act,faction:f}:{act:Act;faction:Faction}) {
  const [category,setCategory]=useState<Dispatch['category']>('Rumor');
  return <div className="card">
    <h3>Para todo o grupo</h3>
    <p>Somente os campos abaixo entram no histórico público. Use nomes de cobertura.</p>
    <Order act={act} label="Publicar no mural" build={r=>({
      kind:'faction.publish',id:f.id,revision:f.revision,alias:r('alias'),contact:r('contact'),category,
      message:r('message'),cost:category==='Oferta'?r('cost'):undefined
    })}>
      <Field short name="alias" title="Organização conhecida"/>
      <Field short name="contact" title="Contato público"/>
      <label>Tipo de comunicado<select value={category} onChange={e=>setCategory(e.target.value as Dispatch['category'])}>
        {['Rumor','Pista','Oferta','Consequência'].map(x=><option key={x}>{x}</option>)}
      </select></label>
      <Field name="message" title="Texto para o grupo"/>
      {category==='Oferta' && <Field short name="cost" title="Custo do favor"/>}
    </Order>
  </div>;
}

export function Factions(props:Props) {
  const {state,master,act}=props;
  if(!master&&!state.dispatches?.length) return null;
  return <section className="factions">
    <header><Plate topic="faccoes"/>
      <div><h2>Facções e contatos</h2><small><Icon name="group"/>Mural do grupo · {state.dispatches?.length??0} {state.dispatches?.length===1?'comunicado':'comunicados'}</small>
    {master && !state.dispatches?.length && <p className="muted">O mural está vazio. Ative uma facção em segredo e publique um comunicado quando quiser.</p>}
    </div></header>
    {master && <PrivatePanel {...props}/>}
    <div className="board">{state.dispatches?.map(d=><article className="card dispatch" key={d.id}>
      <strong>{d.category} · {d.alias}</strong>
      <p>Contato — {d.contact}</p>
      <p>{d.message}</p>
      {d.cost && <>
        <strong>Preço — {d.cost}</strong>
        {d.replies.map(reply=><p key={reply}>Proposta do grupo — {reply}</p>)}
         {d.promise?<article className="dispatch">
          <h3>{d.promise.resolution?'Acordo encerrado':(state.session??1)>=d.promise.due?'Cobrança em aberto':'Compromisso'}</h3>
          <p>{d.promise.terms} · até a sessão {d.promise.due}</p>
          <p>Se ficar em aberto · {d.promise.consequence}</p>
          {d.promise.resolution?<p>{d.promise.resolution}</p>:master && <Order act={act} label="Concluir compromisso" build={r=>({kind:'favor.resolve',id:d.id,resolution:r('resolution')})}>
            <Field name="resolution" title="Resultado do acordo e nova cena"/>
          </Order>}
        </article>:d.outcome?<p>Desfecho — {d.outcome}</p>:master?
          <>
          {!!d.replies.length && <details><summary>Firmar compromisso entre sessões</summary>
            <Order act={act} label="Firmar acordo público" build={r=>({kind:'favor.accept',id:d.id,terms:r('terms'),due:Number(r('due')),consequence:r('consequence')})}>
              <Field short name="terms" title="Termos combinados"/>
              <label>Prazo em sessões (número da sessão)<input type="number" name="due" min={state.session??1} defaultValue={(state.session??1)+1} required/></label>
              <Field short name="consequence" title="Se o grupo não cumprir"/>
            </Order>
          </details>}
          <Order act={act} label="Encerrar e publicar"  build={r=>({kind:'faction.settle',id:d.id,outcome:r('outcome')})}>
            <Field name="outcome" title="Consequência pública e próximo passo"/>
          </Order></>:
          <Order act={act} label="Propor ao grupo" build={r=>({kind:'faction.reply',id:d.id,response:r('reply')})}>
            <Field name="reply" title="Aceitar, recusar ou negociar?"/>
            <small>A proposta é pública. O mestre registra a decisão após a conversa.</small>
          </Order>}
      </>}
    </article>)}</div>
  </section>;
}

function PrivatePanel(props:Props){
  const [open,setOpen]=useState(false);
  return <><button aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Fechar bastidores':'Conduzir facções'}</button>
    {open && <Desk {...props}/>}</>;
}
