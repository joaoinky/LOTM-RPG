import {human,statNames,validInitial} from './human';
import { z } from 'zod';
import type { SessionState } from './state';

// PostgreSQL jsonb não aceita NUL nem unidades UTF-16 sem par, mesmo escapadas.
function compatible(value:unknown):boolean {
  if(typeof value==='string')return !/[\u0000\uD800-\uDFFF]/u.test(value);
  if(!value||typeof value!=='object')return true;
  return Object.entries(value).every(([key,v])=>compatible(key)&&compatible(v));
}

const id=z.string().uuid(), n=z.number().int().nonnegative().safe(), positive=n.min(1);
const text=(length=600)=>z.string().min(1).max(length).refine(v=>!v.includes('\0'));
const name=text(80), short=text(140), detail=text(), step=n.max(4);
export const sceneSchema=z.object({place:short,situation:detail,known:detail,decision:detail,risk:detail,next:detail}).strict();
export const recapSchema=z.object({session:positive,summary:detail,open:detail,progress:detail,resume:detail,revision:positive}).strict();
export const planSchema=z.object({suspects:z.string().max(600).optional(),essentials:z.array(z.object({
  finding:short,routes:z.string().max(600)
}).strict()).max(12).optional(),scene:sceneSchema,truth:detail,route:detail,ending:detail,revision:positive}).strict();
const clue=z.object({id,title:short,origin:short,body:detail}).strict();
const log=z.object({id,authorId:id.nullable(),body:text(4000),seq:positive}).strict();
const faction=z.object({
  id,revision:positive,name:short,objective:detail,ties:detail,pressure:short,clock:step,
  relation:z.enum(['Desconhecida','Aliada','Em dívida','Cautelosa','Hostil']),move:detail,reason:detail
}).strict();
export const vocation=z.object({job:short,specialty:short,bond:short,resource:short}).strict();
export const track=z.enum(['Perícia','Influência','Equipamento']);
export const study=z.object({goal:short,practice:detail}).strict();
export const training=z.object({study:study.optional(),track,proof:detail,gain:short,cost:short,session:positive,reason:detail.optional()}).strict();
export const condition=z.object({name:short,effect:short,exit:short}).strict();
export const career=z.object({
  growth:z.array(z.object({attribute:short,reason:detail,session:positive}).strict()).optional(),
  legacy:z.record(z.string().min(1).max(24),n.max(30)).optional(),
  study:study.optional(),profile:vocation.optional(),pending:training.optional(),gains:z.array(training).max(human.gradesPerTrack*human.tracks.length).optional(),
  condition:condition.optional(),feedback:detail.optional()}).strict();
export const promiseSchema=z.object({terms:short,due:positive,consequence:short,resolution:detail.optional()}).strict();
const dispatch=z.object({
  promise:promiseSchema.optional(),id,alias:short,contact:short,message:detail,category:z.enum(['Rumor','Pista','Oferta','Consequência']),
  cost:short.optional(),replies:z.array(detail),outcome:detail.optional()
}).strict();
const character=z.object({
  career:career.optional(),id,ownerId:id.nullable(),name,pathway:z.string().max(60),sequence:n.max(9),
  assigned:z.boolean().optional(),attributes:z.record(z.string().min(1).max(24),n.max(30)),hp:n,maxHp:positive.max(100000),
  sanity:n,maxSanity:positive.max(100000), publicNotes:z.string().max(4000),version:positive,updatedSeq:positive,
  journal:z.array(z.object({id,session:positive,scene:short,choice:detail,principle:detail,reason:detail.optional()}).strict()).optional(),
  preparation:z.object({formula:short,itemId:id,itemSeq:positive,itemName:name,ritual:short.nullable(),completed:z.boolean()}).strict().optional()
}).strict();
const item=z.object({id,characterId:id,name,quantity:positive.max(2147483647),rarity:z.enum(['common','rare','artifact']),
  updatedSeq:positive,artifact:z.object({effect:detail,cost:detail,containment:detail}).strict().optional()}).strict();

export const backupSchema=z.object({format:z.literal('mesa-lotm/1'),state:z.object({
  recaps:z.array(recapSchema).optional(),plan:planSchema.optional(),scene:sceneSchema.optional(),
  campaignId:id,seq:n,session:positive.optional(),pressure:z.object({label:short,step}).strict().optional(),
  factions:z.array(faction).optional(),moves:z.array(faction).max(60).optional(),dispatches:z.array(dispatch).optional(),
  drafts:z.array(clue).optional(),clues:z.array(clue).optional(),theories:z.array(log).optional(),
  characters:z.record(id,character),items:z.record(id,item),log:z.array(log).max(200),
  masterNotes:z.array(z.object({id,characterId:id.nullable(),body:text(8000),seq:positive}).strict()).max(500)
}).strict()}).strict().refine(({state:s})=>{
  const entities=[...Object.values(s.characters),...Object.values(s.items),...s.log,...s.masterNotes,
    ...s.clues??[],...s.drafts??[],...s.theories??[],...s.dispatches??[],...s.factions??[],
    ...Object.values(s.characters).flatMap(c=>c.journal??[])];
  for(const c of Object.values(s.characters)){
    const growth=c.career?.growth??[],gains=c.career?.gains??[];
    if(growth.length*human.gainsPerAttribute>gains.length||new Set(gains.map(g=>g.session)).size!==gains.length)return false;
    if(human.tracks.some(track=>gains.filter(g=>g.track===track).length>human.gradesPerTrack))return false;
    if(c.assigned){
      const initial={...c.attributes};
      for(const g of growth){
        if(!statNames.includes(g.attribute))return false;
        initial[g.attribute]=(initial[g.attribute]??0)-1;
      }
      if(!validInitial(initial))return false;
    }
  }
  return new Set(entities.map(e=>e.id)).size===entities.length &&
    Object.entries(s.characters).every(([k,c])=>k===c.id && c.hp<=c.maxHp && c.sanity<=c.maxSanity && c.updatedSeq<=s.seq) &&
    Object.entries(s.items).every(([k,i])=>k===i.id && s.characters[i.characterId] && i.updatedSeq<=s.seq) &&
    s.masterNotes.every(m=>!m.characterId||s.characters[m.characterId]) &&
    compatible(s);
});
// O limite se aplica à importação. A exportação deve continuar possível acima dele.
export const BACKUP_BYTES=1024*1024;
export const byteLength=(value:string)=>new TextEncoder().encode(value).byteLength;
export const importSchema=backupSchema.refine(b=>byteLength(JSON.stringify(b))<=BACKUP_BYTES,'backup acima de 1 MiB');
export function readBackup(bytes:ArrayBuffer){
  if(bytes.byteLength>BACKUP_BYTES)throw Error('backup acima de 1 MiB');
  const json=new TextDecoder('utf-8',{fatal:true,ignoreBOM:false}).decode(bytes);
  return importSchema.parse(JSON.parse(json));
}
export type Backup=z.infer<typeof backupSchema>;
export function backupOf(state:SessionState):Backup {
  return backupSchema.parse({format:'mesa-lotm/1',state});
}

// A revisão de origem não pode tornar um lote obsoleto válido na nova campanha.
export function restore(s:Backup['state'],campaignId:string,newId:()=>string):SessionState {
  const ids=new Map<string,string>();
  function map(old:string){
    if(!ids.has(old)) ids.set(old,newId());
    return ids.get(old)!;
  }
  const rows=<T extends {id:string}>(xs:T[]=[])=>xs.map(x=>({...x,id:map(x.id)}));
  const logs=(xs:z.infer<typeof log>[]=[])=>rows(xs).map(x=>({...x,authorId:null,seq:1}));
  const copy:SessionState={...s,campaignId,seq:1,characters:{},items:{},log:logs(s.log),theories:s.theories&&logs(s.theories),
    masterNotes:rows(s.masterNotes).map(m=>({...m,seq:1,characterId:m.characterId && map(m.characterId)})),
    factions:s.factions&&rows(s.factions),moves:s.moves&&rows(s.moves),dispatches:s.dispatches&&rows(s.dispatches),drafts:s.drafts&&rows(s.drafts),clues:s.clues&&rows(s.clues)};
  for(const c of Object.values(s.characters)){
    const p=c.preparation;
    copy.characters[map(c.id)]={...c,id:map(c.id),ownerId:null,updatedSeq:1,journal:rows(c.journal),
      preparation:p && {...p,itemId:map(p.itemId),itemSeq:s.items[p.itemId]?.updatedSeq===p.itemSeq?1:Number.MAX_SAFE_INTEGER}};
  }
  for(const i of rows(Object.values(s.items))) copy.items[i.id]={...i,characterId:map(i.characterId),updatedSeq:1};
  return copy;
}
