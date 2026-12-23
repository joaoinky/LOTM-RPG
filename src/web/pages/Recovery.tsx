import {useState} from 'react';
import {backupOf,readBackup,BACKUP_BYTES,type Backup} from '../../shared/backup';
import type {SessionState} from '../../shared/state';
import type {AckMessage,ActionInput} from '../../shared/protocol';

export function Recovery({state,ready,act,members}:{state:SessionState;ready:boolean;act:(a:ActionInput)=>Promise<AckMessage>;members:{id:string;name:string}[]}){
  const [copy,setCopy]=useState<Backup>();
  const [notice,say]=useState('');
  const [busy,wait]=useState(false);
  function download(){
    try{
      const file=new Blob([JSON.stringify(backupOf(state))],{type:'application/json'});
      const a=document.createElement('a');
      a.href=URL.createObjectURL(file);
      a.download='mesa-privada-'+state.seq+'.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      say(file.size>BACKUP_BYTES?'Arquivo excede 1 MiB. Guarde a cópia, a importação atual não suporta este tamanho.':'Backup gerado. Mantenha o arquivo em local privado.');
    }catch{say('Não foi possível validar o estado. Mantenha esta campanha.');}
  }
  async function preview(file?:File){
    setCopy(undefined);say('');
    if(!file)return;
    if(file.size>BACKUP_BYTES)return say('Limite de restauração de 1 MiB.');
    wait(true);
    try{setCopy(readBackup(await file.arrayBuffer()));}
    catch{say('Backup inválido ou versão incompatível.');}
    finally{wait(false);}
  }
  return <section className="card">
    <h2>Arquivo do mestre</h2>
    <p>Inclui segredos, fichas e notas. Guarde em local seguro. Para recuperar, crie outra campanha em branco e abra este painel antes de jogar.</p>
    <button disabled={!ready||busy} onClick={download}>Baixar backup privado</button>
    {state.seq===0 && <>
      <label>Arquivo de backup · até 1 MiB<input disabled={busy} type="file" accept=".json" onChange={e=>void preview(e.target.files?.[0])}/></label>
      {copy && <article className="dispatch">
        Sessão {copy.state.session??1} · {Object.keys(copy.state.characters).length} fichas · {copy.state.masterNotes.length} notas privadas · {copy.state.clues?.length??0} pistas públicas
        <p>Use apenas arquivos confiáveis. Convite novo, sem participantes herdados. Reatribua as fichas após convidar o grupo.</p>
        <button disabled={!ready||busy} onClick={async()=>{
          wait(true);
          try{
            const ack=await act({kind:'archive.restore',backup:copy});
            if(ack.status!=='rejected')setCopy(undefined);
          }finally{wait(false);}
        }}>Restaurar nesta campanha vazia</button>
      </article>}
    </>}
    {notice && <p role="status">{notice}</p>}
    {Object.values(state.characters).map(c=><label key={c.id}>Controle de {c.name}
      <select value={c.ownerId??''} disabled={!ready} onChange={e=>{
        const ownerId=e.target.value||null;
        if(confirm('Alterar quem controla '+c.name+'?')) void act({kind:'character.assign',characterId:c.id,ownerId,expectedVersion:c.version});
      }}>
        <option value="">Somente mestre</option>
        {members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </label>)}
  </section>;
}
