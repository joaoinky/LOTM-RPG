// Modelo de estado da sessão e redutor determinístico de eventos.
// Compartilhado entre o Durable Object (autoridade) e o frontend (réplica).
// Regra: o estado só muda aplicando eventos em ordem de seq. Assim,
// checkpoint + eventos posteriores sempre reproduzem o mesmo estado.

export type Role = 'master' | 'player';
export type Rarity = 'common' | 'rare' | 'artifact';
export type Visibility = 'all' | 'master';

import type { Action } from './protocol';

export type Faction = Omit<Extract<Action,{kind:'faction.move'}>,'kind'|'id'> & { id:string };
import type {z} from 'zod';
import type {career,promiseSchema} from './backup';
export type Career=z.infer<typeof career>;
export interface Dispatch {
  promise?:z.infer<typeof promiseSchema>;
  id:string;
  alias:string;
  contact:string;
  message:string;
  category:Extract<Action,{kind:'faction.publish'}>['category'];
  cost?:string;
  replies:string[];
  outcome?:string;
}

export interface Clue {
  id: string;
  title: string;
  origin: string;
  body: string;
}
export interface ActingEntry {
  id: string;
  session: number;
  scene: string;
  choice: string;
  principle: string;
  reason?: string;
}
export interface Preparation {
  formula: string;
  itemId: string;
  itemSeq: number;
  itemName: string;
  ritual: string | null;
  completed: boolean;
}
export interface Character {
  career?:Career;
  journal?: ActingEntry[];
  preparation?: Preparation;
  id: string;
  ownerId: string | null;
  name: string;
  pathway: string;
  sequence: number; // 9 (mais baixa) .. 0 (mais alta)
  assigned?:boolean;
  attributes: Record<string, number>;
  hp: number;
  maxHp: number;
  sanity: number;
  maxSanity: number;
  publicNotes: string;
  version: number;
  updatedSeq: number;
}

export interface Item {
  artifact?: { effect: string; cost: string; containment: string };
  id: string;
  characterId: string;
  name: string;
  quantity: number;
  rarity: Rarity;
  updatedSeq: number;
}

export interface LogEntry {
  id: string;
  authorId: string | null;
  body: string;
  seq: number;
}

export interface MasterNote {
  id: string;
  characterId: string | null;
  body: string;
  seq: number;
}

export type Plan=Extract<Action,{kind:'plan.save'}>['plan'];
export type Recap=Extract<Action,{kind:'session.recap'}>['recap'];
export interface SessionState {
  recaps?:Recap[];
  plan?:Plan;
  scene?:Plan['scene'];
  factions?: Faction[];
  moves?: Faction[];
  dispatches?: Dispatch[];
  drafts?: Clue[];
  clues?: Clue[];
  theories?: LogEntry[];
  session?: number;
  pressure?: { label: string; step: number };
  campaignId: string;
  seq: number;
  characters: Record<string, Character>;
  items: Record<string, Item>;
  log: LogEntry[];
  /** Somente no estado do servidor e na réplica do mestre. Jogadores recebem sempre []. */
  masterNotes: MasterNote[];
}

export const LOG_LIMIT_IN_STATE = 200;
export const MASTER_NOTES_LIMIT_IN_STATE = 500;

export function emptyState(campaignId: string): SessionState {
  return { campaignId, seq: 0, characters: {}, items: {}, log: [], masterNotes: [] };
}

// ------------------------- Eventos de domínio -------------------------

export type DomainEvent =
  | {type:'attributes.set';payload:{characterId:string;attributes:Record<string,number>;career:Career}}
  | {type:'session.recapped';payload:Recap}
  | {type:'career.updated';payload:{characterId:string;career:Career}}
  | {type:'favor.updated';payload:{id:string;promise:NonNullable<Dispatch['promise']>}}
  | {type:'plan.saved';payload:{plan:Plan;drafts?:Clue[]}}
  | {type:'scene.published';payload:Plan['scene']}
  | {type:'clue.edited';payload:Clue}
  | { type:'archive.checkpoint';payload:{format:'mesa-lotm/1'} }
  | { type:'archive.restored'; payload:SessionState }
  | { type:'character.assigned'; payload:{characterId:string;ownerId:string|null} }
  | { type: 'faction.moved'; payload: Faction }
  | { type: 'faction.published'; payload: Dispatch }
  | { type: 'faction.replied'; payload: { id:string; response:string } }
  | { type: 'faction.settled'; payload: { id:string; outcome:string } }
  | { type: 'clue.drafted'; payload: Clue }
  | { type: 'clue.revealed'; payload: Clue }
  | { type: 'case.theorized'; payload: Omit<LogEntry, 'seq'> }
  | { type: 'case.started'; payload: { session: number } }
  | { type: 'case.pressure_set'; payload: { label: string; step: number } }
  | { type: 'acting.recorded'; payload: { characterId: string; entry: ActingEntry } }
  | { type: 'acting.confirmed'; payload: { characterId: string; entryId: string; reason: string } }
  | { type: 'potion.prepared'; payload: { characterId: string; preparation: Preparation } }
  | { type: 'potion.advanced'; payload: { characterId: string; itemId: string; itemSeq: number } }
  | { type: 'character.created'; payload: { character: Omit<Character, 'version' | 'updatedSeq'> } }
  | {
      type: 'character.updated';
      payload: {
        characterId: string;
        changes: Partial<
          Pick<Character, 'hp' | 'sanity' | 'publicNotes' | 'name' | 'pathway' | 'attributes' | 'maxHp' | 'maxSanity'>
        >;
      };
    }
  | { type: 'character.sequence_changed'; payload: { characterId: string; from: number; to: number } }
  | { type: 'item.added'; payload: { item: Omit<Item, 'updatedSeq'> } }
  | { type: 'item.consumed'; payload: { itemId: string; characterId: string; quantity: number } }
  | {
      type: 'item.transferred';
      payload: {
        itemId: string;
        fromCharacterId: string;
        toCharacterId: string;
        quantity: number;
        newItemId: string | null;
      };
    }
  | { type: 'log.added'; payload: { entry: Omit<LogEntry, 'seq'> } }
  | { type: 'master.note_added'; payload: { note: Omit<MasterNote, 'seq'> } };

export type EventType = DomainEvent['type'];

/** Envelope versionado e ordenado de um evento da campanha. */
export type CampaignEvent = DomainEvent & {
  v: 1;
  seq: number;
  eventId: string;
  actionId: string;
  campaignId: string;
  actorId: string | null;
  visibility: Visibility;
  ts: number;
};

export function visibilityOf(type: EventType): Visibility {
  return type==='plan.saved'||type==='clue.edited'||type==='archive.checkpoint'||type==='archive.restored' || type === 'faction.moved' || type === 'master.note_added' || type === 'clue.drafted' ? 'master' : 'all';
}

function bump(c: Character, seq: number): Character {
  return { ...c, version: c.version + 1, updatedSeq: seq };
}

/**
 * Aplica um evento (puro; não muta a entrada). Lança erro se o evento não
 * for o próximo da sequência — nunca se aplica evento fora de ordem.
 */
export function applyEvent(state: SessionState, ev: CampaignEvent): SessionState {
  if (ev.seq !== state.seq + 1) {
    throw new Error(`out_of_order: state.seq=${state.seq} event.seq=${ev.seq}`);
  }
  const s: SessionState = {
    ...state,
    seq: ev.seq,
    characters: { ...state.characters },
    items: { ...state.items },
  };
  switch (ev.type) {
    case 'attributes.set': {
      const {characterId,attributes,career}=ev.payload;
      s.characters[characterId]={...bump(s.characters[characterId]!,ev.seq),attributes,career,assigned:true};
      break;
    }
    case 'session.recapped':
      s.recaps=[ev.payload,...(s.recaps??[]).filter(r=>r.session!==ev.payload.session)];
      break;
    case 'career.updated': {
      const {characterId,career}=ev.payload;
      s.characters[characterId]={...bump(s.characters[characterId]!,ev.seq),career};
      break;
    }
    case 'favor.updated':
      s.dispatches=s.dispatches?.map(d=>d.id===ev.payload.id?{...d,promise:ev.payload.promise}:d);
      break;
    case 'plan.saved':
      s.plan=ev.payload.plan;
      if(ev.payload.drafts) s.drafts=[...(s.drafts??[]),...ev.payload.drafts];
      break;
    case 'scene.published': s.scene=ev.payload;break;
    case 'clue.edited': s.drafts=s.drafts?.map(c=>c.id===ev.payload.id?ev.payload:c);break;
    case 'archive.checkpoint': throw Error('missing_restore_checkpoint');
    case 'archive.restored': return ev.payload;
    case 'character.assigned': {
      const {characterId,ownerId}=ev.payload;
      s.characters[characterId]={...bump(s.characters[characterId]!,ev.seq),ownerId};
      break;
    }
    case 'faction.moved':
      s.factions = [ev.payload,...(s.factions ?? []).filter(f=>f.id!==ev.payload.id)];
      s.moves = [ev.payload,...(s.moves ?? [])].slice(0,60);
      break;
    case 'faction.published':
      s.dispatches = [ev.payload,...(s.dispatches ?? [])];
      break;
    case 'faction.replied':
      s.dispatches = s.dispatches?.map(d=>d.id===ev.payload.id ? {...d,replies:[...d.replies,ev.payload.response]} : d);
      break;
    case 'faction.settled':
      s.dispatches = s.dispatches?.map(d=>d.id===ev.payload.id ? {...d,outcome:ev.payload.outcome} : d);
      break;
    case 'clue.drafted':
      s.drafts = [...(s.drafts ?? []), ev.payload];
      break;
    case 'clue.revealed':
      if (s.drafts) s.drafts = s.drafts.filter((d) => d.id !== ev.payload.id);
      s.clues = [...(s.clues ?? []), ev.payload];
      break;
    case 'case.theorized':
      s.theories = [...(s.theories ?? []), { ...ev.payload, seq: ev.seq }];
      break;
    case 'case.started':
      s.session = ev.payload.session;
      break;
    case 'case.pressure_set':
      s.pressure = ev.payload;
      break;
    case 'acting.recorded':
    case 'acting.confirmed':
    case 'potion.prepared':
    case 'potion.advanced': {
      const c = s.characters[ev.payload.characterId];
      if (!c) throw new Error('unknown_character');
      const next = bump(c, ev.seq);
      if (ev.type === 'acting.recorded') next.journal = [...(c.journal ?? []), ev.payload.entry];
      if (ev.type === 'acting.confirmed') {
        const { entryId, reason } = ev.payload;
        next.journal = c.journal?.map((e) => (e.id === entryId ? { ...e, reason } : e));
      }
      if (ev.type === 'potion.prepared') next.preparation = ev.payload.preparation;
      if (ev.type === 'potion.advanced') {
        const it = s.items[ev.payload.itemId];
        if (!it || it.characterId !== c.id || it.updatedSeq !== ev.payload.itemSeq || c.sequence !== 9)
          throw new Error('invalid_advance');
        if (it.quantity === 1) delete s.items[it.id];
        else s.items[it.id] = { ...it, quantity: it.quantity - 1, updatedSeq: ev.seq };
        next.sequence = 8;
      }
      s.characters[c.id] = next;
      break;
    }
    case 'character.created': {
      const c = ev.payload.character;
      s.characters[c.id] = { ...c, attributes: { ...c.attributes }, version: 1, updatedSeq: ev.seq };
      break;
    }
    case 'character.updated': {
      const c = s.characters[ev.payload.characterId];
      if (!c) throw new Error('unknown_character');
      s.characters[c.id] = bump({ ...c, ...ev.payload.changes }, ev.seq);
      break;
    }
    case 'character.sequence_changed': {
      const c = s.characters[ev.payload.characterId];
      if (!c) throw new Error('unknown_character');
      s.characters[c.id] = bump({ ...c, sequence: ev.payload.to }, ev.seq);
      break;
    }
    case 'item.added': {
      s.items[ev.payload.item.id] = { ...ev.payload.item, updatedSeq: ev.seq };
      break;
    }
    case 'item.consumed': {
      const it = s.items[ev.payload.itemId];
      if (!it) throw new Error('unknown_item');
      const remaining = it.quantity - ev.payload.quantity;
      if (remaining < 0) throw new Error('negative_quantity');
      if (remaining === 0) delete s.items[it.id];
      else s.items[it.id] = { ...it, quantity: remaining, updatedSeq: ev.seq };
      break;
    }
    case 'item.transferred': {
      const it = s.items[ev.payload.itemId];
      if (!it) throw new Error('unknown_item');
      const { quantity, toCharacterId, newItemId } = ev.payload;
      if (quantity === it.quantity || newItemId === null) {
        s.items[it.id] = { ...it, characterId: toCharacterId, updatedSeq: ev.seq };
      } else {
        s.items[it.id] = { ...it, quantity: it.quantity - quantity, updatedSeq: ev.seq };
        s.items[newItemId] = { ...it, id: newItemId, characterId: toCharacterId, quantity, updatedSeq: ev.seq };
      }
      break;
    }
    case 'log.added': {
      s.log = [...state.log, { ...ev.payload.entry, seq: ev.seq }].slice(-LOG_LIMIT_IN_STATE);
      break;
    }
    case 'master.note_added': {
      s.masterNotes = [...state.masterNotes, { ...ev.payload.note, seq: ev.seq }].slice(-MASTER_NOTES_LIMIT_IN_STATE);
      break;
    }
  }
  return s;
}

/** Avança apenas o número de sequência (evento invisível para este cliente). */
export function applyTick(state: SessionState, seq: number): SessionState {
  if (seq !== state.seq + 1) throw new Error(`out_of_order: state.seq=${state.seq} tick.seq=${seq}`);
  return { ...state, seq };
}

/** Visão filtrada do estado para um papel. Segredos nunca saem para jogadores. */
export function viewFor(state: SessionState, role: Role): SessionState {
  if (role === 'master') return state;
  const { plan, drafts, factions, moves, ...visible } = state;
  return { ...visible, masterNotes: [] };
}

export function replay(base: SessionState, events: CampaignEvent[]): SessionState {
  let s = base;
  for (const ev of [...events].sort((a, b) => a.seq - b.seq)) {
    if (ev.seq <= s.seq) continue;
    s = applyEvent(s, ev);
  }
  return s;
}
