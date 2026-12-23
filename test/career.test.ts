import {randomUUID as id} from 'node:crypto';
import {it,expect} from 'vitest';
import {decide} from '../src/worker/engine/decide';
import {emptyState,applyEvent,visibilityOf,type CampaignEvent} from '../src/shared/state';
import {ActionSchema,type ActionInput} from '../src/shared/protocol';
import {backupOf,restore} from '../src/shared/backup';

it.each(['','Vidente'])('formação com aprovação e limites independentes de poções (%s)',pathway=>{
  let state=emptyState(id());
  const characterId=id(),ownerId=id(),master=id();
  function send(input:ActionInput,userId=master){
    const action=ActionSchema.parse(input);
    const decision=decide({state,principal:{userId,role:userId===master?'master':'player'},ownerIsMember:true,newId:id},action);
    if(!decision.ok)return decision.code;
    const event={...decision.event,seq:state.seq+1,visibility:visibilityOf(decision.event.type),campaignId:state.campaignId,
      actorId:userId,eventId:id(),actionId:id(),ts:0,v:1} as CampaignEvent;
    state=applyEvent(state,event);
    return 'ok';
  }
  expect(send({kind:'character.create',characterId,ownerId,name:'Eva',maxHp:9,maxSanity:9,pathway})).toBe('ok');
  const target=()=>({characterId,expectedVersion:state.characters[characterId]!.version});
  const profile={job:'Escriturária',specialty:'Escalas',bond:'Colega',resource:'Livro'};
  const start={kind:'career.start' as const,...target(),profile};
  expect(send(start,ownerId)).toBe('forbidden');
  expect(send(start)).toBe('ok');
  const propose=(proof:string)=>({kind:'career.propose' as const,...target(),proof,track:'Perícia' as const,gain:proof+' técnica',cost:'Só com originais'});
  const review=()=>({kind:'career.review' as const,...target(),approve:true,reason:'Prova independente'});
  const study={goal:'Ler escalas',practice:'Examinei o livro com uma colega'};
  expect(send({kind:'career.study',...target(),study},ownerId)).toBe('ok');
  expect(send(propose(study.practice),ownerId)).toBe('invalid_state');
  expect(send(propose('Auditoria'),id())).toBe('forbidden');
  expect(send(propose('Auditoria'),ownerId)).toBe('ok');
  expect(send(review(),ownerId)).toBe('forbidden');
  const accepted=review();
  expect(send(accepted)).toBe('ok');
  expect(send(accepted)).toBe('stale_version');
  expect(send(propose('Comparação'),ownerId)).toBe('invalid_state');
  expect(send({kind:'case.next',session:1})).toBe('ok');
  expect(send(propose('AUDITORIA!'),ownerId)).toBe('invalid_state');
  expect(send(propose('Comparação'),ownerId)).toBe('ok');
  expect(send(review())).toBe('ok');
  expect(send({kind:'case.next',session:2})).toBe('ok');
  expect(send(propose('Teste'),ownerId)).toBe('invalid_state');
  const condition={kind:'career.condition' as const,...target(),condition:{name:'Exausta',effect:'Pedir ajuda',exit:'Dormir'}};
  expect(send(condition,ownerId)).toBe('forbidden');
  expect(send(condition)).toBe('ok');
  const restored=Object.values(restore(backupOf(state).state,id(),id).characters)[0]!;
  expect(restored.career?.gains).toHaveLength(2);
  expect(restored.career?.condition?.exit).toBe('Dormir');
  expect(restored.career?.gains?.[0]?.study).toEqual(study);
  expect(restored.pathway).toBe(pathway);
  expect(restored.journal).toEqual([]);
  expect(send({...condition,...target(),condition:null})).toBe('ok');
  expect(state.characters[characterId]!.career?.condition).toBeUndefined();
});
