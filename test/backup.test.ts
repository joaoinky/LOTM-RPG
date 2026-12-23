import {it,expect} from 'vitest';
import {randomUUID as id} from 'node:crypto';
import {BACKUP_BYTES,importSchema,readBackup,backupOf,backupSchema} from '../src/shared/backup';
import {emptyState,viewFor,visibilityOf} from '../src/shared/state';
import {decide} from '../src/worker/engine/decide';
import {SessionClient} from '../src/web/realtime/client';

it('recupera em outra campanha sem dar acesso antigo e bloqueia arquivos incompatíveis',()=>{
  const s=emptyState(id()),userId=id(),cid=id(),iid=id();
  s.seq=3;
  s.characters[cid]={id:cid,name:'Eva',ownerId:userId,attributes:{},pathway:'',sequence:9,hp:5,maxHp:5,sanity:5,maxSanity:5,publicNotes:'',updatedSeq:1,version:1};
  s.items[iid]={id:iid,characterId:cid,name:'Chave',quantity:1,rarity:'common',updatedSeq:2};
  s.masterNotes=[{id:id(),body:'privado',characterId:cid,seq:3}];
  const backup=backupOf(s);
  expect(backupSchema.safeParse({...backup,format:'v2'}).success).toBe(false);
  expect(backupSchema.safeParse({...backup,state:{...s,characters:{}}}).success).toBe(false);
  const ctx={principal:{role:'master' as const,userId},state:emptyState(id()),newId:id};
  const a={kind:'archive.restore' as const,backup};
  expect(decide({...ctx,principal:{role:'player',userId}},a).ok).toBe(false);
  const d=decide(ctx,a);
  if(!d.ok||d.event.type!=='archive.restored')throw Error();
  const copy=d.event.payload;
  expect(visibilityOf(d.event.type)).toBe('master');
  expect(JSON.stringify(viewFor(copy,'player'))).not.toContain('privado');
  expect(JSON.stringify(copy)).not.toContain(userId);
  expect(copy.masterNotes[0]!.characterId).toBe(Object.values(copy.items)[0]!.characterId);
  expect(copy.masterNotes[0]!.characterId).not.toBe(cid);
  expect(decide({...ctx,state:copy},a).ok).toBe(false);
});
it('confirma operação reservada quando a reconexão informa persistência',async()=>{
  const actionId=id(),campaignId=id();
  const client=new SessionClient({campaignId,openSocket:async()=>{throw Error()}});
  const p=client.perform({kind:'item.consume',itemId:id(),quantity:1},actionId);
  client.onMessage(JSON.stringify({v:1,type:'ack',status:'pending',actionId,seq:4}));
  expect((await p).status).toBe('pending');
  client.onMessage(JSON.stringify({v:1,type:'snapshot',state:{...emptyState(campaignId),seq:4},seq:4,lastPersistedSeq:4}));
  expect(client.pending.size).toBe(0);
  expect(client.confirmation).toContain('#4');
});

it('mantém o piloto privado e impede uma segunda carga',()=>{
  const ctx={principal:{role:'master' as const,userId:id()},state:emptyState(id()),newId:id};
  const a={kind:'pilot.load' as const};
  expect(decide({...ctx,principal:{role:'player',userId:id()}},a).ok).toBe(false);
  const d=decide(ctx,a);
  if(!d.ok||d.event.type!=='plan.saved') throw Error();
  const state={...ctx.state,...d.event.payload,seq:1};
  expect(backupOf(state).state.drafts).toHaveLength(4);
  expect(decide({...ctx,state},a).ok).toBe(false);
  expect(visibilityOf(d.event.type)).toBe('master');
  expect(viewFor(state,'player').plan).toBeUndefined();
  expect(viewFor(state,'player').drafts).toBeUndefined();
  const pub=decide({...ctx,state},{kind:'scene.publish',revision:1});
  expect(pub.ok&&pub.event.payload).toEqual(state.plan.scene);
});

it('resumo público é revisável pelo mestre da sessão e mantém os bastidores privados',()=>{
  const principal={role:'master' as const,userId:id()};
  const ctx={principal,state:emptyState(id()),newId:id};
  const recap={session:1,revision:1,summary:'Fato',open:'Dívida',resume:'Decisão',progress:'Treino'};
  const action={kind:'session.recap' as const,recap};
  expect(decide({...ctx,principal:{role:'player',userId:id()}},action).ok).toBe(false);
  const state={...ctx.state,recaps:[recap]};
  expect(decide({...ctx,state},action).ok).toBe(false);
  const revised={...action,recap:{...recap,revision:2}};
  expect(decide({...ctx,state},revised).ok).toBe(true);
  expect(decide({...ctx,state:{...state,session:2}},revised).ok).toBe(false);
  expect(backupOf(state).state.recaps).toEqual([recap]);
});

it('limita os bytes antes da leitura e após normalização e exige texto UTF-8 válido para jsonb',()=>{
  expect(()=>readBackup(new ArrayBuffer(BACKUP_BYTES+1))).toThrow();
  expect(()=>readBackup(new Uint8Array([255]).buffer)).toThrow();
  const state=emptyState(id());
  state.seq=200;
  state.masterNotes=Array.from({length:200},(_,i)=>({id:id(),characterId:null,seq:i+1,body:'á'.repeat(3000)}));
  const file=backupOf(state);
  expect(importSchema.safeParse(file).success).toBe(false);
  for(const body of ['\u0000','\ud800']){
    expect(importSchema.safeParse({...file,state:{...state,masterNotes:[{...state.masterNotes[0],body}]}}).success).toBe(false);
  }
});
