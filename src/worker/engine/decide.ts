import {human,validInitial,statNames} from '../../shared/human';
import {pilot} from './pilot';
import {restore} from '../../shared/backup';
import rules from '../../shared/rules.json';
// Validação de permissões e regras de jogo no servidor.
// Recebe a intenção do cliente (Action) e devolve o evento de domínio a
// ser gravado, ou uma rejeição. Função pura: fácil de testar.
import type { Action, RejectCode } from '../../shared/protocol';
import type { DomainEvent, Role, SessionState } from '../../shared/state';

export interface Principal {
  userId: string;
  role: Role;
}

export type Decision =
  | { ok: true; event: DomainEvent; critical: boolean }
  | { ok: false; code: RejectCode; message: string };

export interface DecideContext {
  state: SessionState;
  principal: Principal;
  /** Para character.create com ownerId: o dono é participante ativo da campanha? */
  ownerIsMember?: boolean;
  newId: () => string;
}

const reject = (code: RejectCode, message: string): Decision => ({ ok: false, code, message });

function canControl(ctx: DecideContext, characterId: string): Decision | null {
  const c = ctx.state.characters[characterId];
  if (!c) return reject('not_found', 'personagem não encontrado');
  if (ctx.principal.role === 'master') return null;
  if (c.ownerId !== ctx.principal.userId) return reject('forbidden', 'você não controla este personagem');
  return null;
}

export function decide(ctx: DecideContext, action: Action): Decision {
  const { state, principal } = ctx;
  const isMaster = principal.role === 'master';

  switch (action.kind) {
    case 'attributes.assign':
    case 'attributes.grow': {
      const {characterId,expectedVersion}=action;
      const denied=canControl(ctx,characterId);
      if(denied)return denied;
      const c=state.characters[characterId]!;
      if(c.version!==expectedVersion)return reject('stale_version','confira a ficha atualizada');
      const career={...c.career};
      let attributes={...c.attributes};
      if(action.kind==='attributes.assign'){
        if(c.assigned||!validInitial(action.attributes))return reject('invalid_state','distribuição inválida ou já confirmada');
        if(Object.keys(c.attributes).length)career.legacy=c.attributes;
        attributes=action.attributes;
      }else{
        if(!isMaster)return reject('forbidden','somente o mestre aprova a evolução');
        const {attribute,reason}=action;
        const growth=career.growth??[];
        if(!c.assigned||!statNames.includes(attribute)||(career.gains?.length??0)<(growth.length+1)*human.gainsPerAttribute)
          return reject('invalid_state','faltam conquistas ou distribuição inicial');
        attributes[attribute]=attributes[attribute]!+1;
        career.growth=[...growth,{attribute,reason,session:state.session??1}];
      }
      return {ok:true,critical:true,event:{type:'attributes.set',payload:{characterId,attributes,career}}};
    }
    case 'session.recap': {
      if(!isMaster)return reject('forbidden','somente o mestre publica o resumo');
      const r=action.recap;
      const previous=state.recaps?.find(x=>x.session===r.session);
      if(r.session!==(state.session??1)||r.revision!==(previous?.revision??0)+1)
        return reject('stale_version','revise o resumo e a sessão');
      return {ok:true,critical:true,event:{type:'session.recapped',payload:r}};
    }
    case 'career.study':
    case 'career.start':
    case 'career.condition':
    case 'career.propose':
    case 'career.review': {
      const {characterId,expectedVersion}=action;
      const denied=canControl(ctx,characterId);
      if(denied)return denied;
      const c=state.characters[characterId]!;
      if(c.version!==expectedVersion)return reject('stale_version','confira a ficha atualizada');
      const career={...c.career};
      const gains=career.gains??[];
      const session=state.session??1;
      if(action.kind==='career.study'){
        if(!career.profile||career.pending)return reject('invalid_state','confira sua formação e propostas');
        career.study=action.study??undefined;
      }else if(action.kind==='career.start'){
        if(!isMaster)return reject('forbidden','combine a formação com o mestre');
        career.profile=action.profile;
      }else if(action.kind==='career.condition'){
        if(!isMaster)return reject('forbidden','somente o mestre altera condições');
        career.condition=action.condition??undefined;
      }else if(action.kind==='career.propose'){
        const {track,proof,gain,cost}=action;
        const norm=(s:string)=>s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
        if(!career.profile||!career.study||career.pending||!norm(proof)||gains.some(g=>g.session===session||norm(g.proof)===norm(proof)||norm(g.gain)===norm(gain))||
          gains.filter(g=>g.track===track).length>=rules.human.gradesPerTrack)
          return reject('invalid_state','use outro feito e uma conquista nova, treine para avançar até uma vez por sessão e três por área');
        if(norm(proof)===norm(career.study.practice)||!norm(career.study.goal)||!norm(career.study.practice))return reject('invalid_state','demonstre em uma situação nova');
        career.pending={track,proof,gain,cost,session,study:career.study};
        delete career.feedback;
      }else{
        if(!isMaster)return reject('forbidden','somente o mestre reconhece avanços');
        if(!career.pending)return reject('invalid_state','não há proposta');
        if(action.approve){
          if(gains.some(g=>g.session===session))return reject('invalid_state','já avançou nesta sessão');
          delete career.study;
          career.gains=[...gains,{...career.pending,session,reason:action.reason}];
        }else career.feedback=action.reason;
        delete career.pending;
      }
      return {ok:true,critical:action.kind==='career.review',event:{type:'career.updated',payload:{characterId,career}}};
    }
    case 'favor.accept':
    case 'favor.resolve': {
      if(!isMaster)return reject('forbidden','somente o mestre firma acordos');
      const d=state.dispatches?.find(d=>d.id===action.id);
      if(!d||d.category!=='Oferta'||d.outcome||d.promise?.resolution)return reject('invalid_state','oferta indisponível');
      if(action.kind==='favor.accept'){
        const {terms,due,consequence}=action;
        if(d.promise||!d.replies.length||due<(state.session??1))return reject('invalid_state','confira a proposta e o prazo');
        return {ok:true,critical:true,event:{type:'favor.updated',payload:{id:d.id,promise:{terms,due,consequence}}}};
      }
      if(!d.promise)return reject('invalid_state','acordo não encontrado');
      return {ok:true,critical:true,event:{type:'favor.updated',payload:{id:d.id,promise:{...d.promise,resolution:action.resolution}}}};
    }
    case 'pilot.load':
      if(!isMaster) return reject('forbidden','somente o mestre prepara');
      if(state.seq) return reject('invalid_state','use uma campanha nova');
      return {ok:true,critical:true,event:{type:'plan.saved',payload:pilot(ctx.newId)}};
    case 'plan.save':
      if(!isMaster) return reject('forbidden','somente o mestre prepara');
      if(action.plan.revision!==(state.plan?.revision??0)+1) return reject('stale_version','revise o roteiro atualizado');
      return {ok:true,critical:false,event:{type:'plan.saved',payload:{plan:action.plan}}};
    case 'scene.publish':
      if(!isMaster) return reject('forbidden','somente o mestre publica');
      if(state.plan?.revision!==action.revision || JSON.stringify(state.scene)===JSON.stringify(state.plan.scene))
        return reject('invalid_state','revise o roteiro antes de publicar');
      return {ok:true,critical:true,event:{type:'scene.published',payload:state.plan.scene}};
    case 'clue.edit': {
      if(!isMaster) return reject('forbidden','somente o mestre edita');
      const {id,title,origin,body,previous}=action;
      if(state.drafts?.find(c=>c.id===id)?.body!==previous) return reject('stale_version','confira a pista');
      return {ok:true,critical:false,event:{type:'clue.edited',payload:{id,title,origin,body}}};
    }
    case 'archive.restore':
      if(!isMaster) return reject('forbidden','somente o mestre restaura');
      if(state.seq!==0 || state.campaignId===action.backup.state.campaignId)
        return reject('invalid_state','crie uma campanha vazia para restaurar');
      return {ok:true,critical:true,event:{type:'archive.restored',payload:restore(action.backup.state,state.campaignId,ctx.newId)}};
    case 'character.assign': {
      if(!isMaster) return reject('forbidden','somente o mestre atribui fichas');
      const {characterId,ownerId,expectedVersion}=action;
      if(state.characters[characterId]?.version!==expectedVersion || (ownerId && !ctx.ownerIsMember))
        return reject('invalid_state','confira a ficha e os participantes ativos');
      return {ok:true,critical:true,event:{type:'character.assigned',payload:{characterId,ownerId}}};
    }
    case 'character.create': {
      if (!isMaster) return reject('forbidden', 'apenas o mestre cria personagens');
      if(Object.keys(action.attributes).length&&!validInitial(action.attributes))
        return reject('invalid_state','confira o orçamento inicial de atributos');
      if (action.sequence !== 9) return reject('invalid_state', 'a ficha começa na Sequência 9');
      if (state.characters[action.characterId]) return reject('invalid_state', 'personagem já existe');
      if (action.ownerId !== null && ctx.ownerIsMember !== true) {
        return reject('invalid_state', 'o dono precisa participar da campanha');
      }
      return {
        ok: true,
        critical: false,
        event: {
          type: 'character.created',
          payload: {
            character: {
              id: action.characterId,
              ownerId: action.ownerId,
              name: action.name,
              pathway: action.pathway,
              sequence: action.sequence,
              attributes: action.attributes,
              assigned:Object.keys(action.attributes).length>0,
              hp: action.maxHp,
              maxHp: action.maxHp,
              sanity: action.maxSanity,
              maxSanity: action.maxSanity,
              publicNotes: '',
            },
          },
        },
      };
    }

    case 'character.update': {
      const denied = canControl(ctx, action.characterId);
      if (denied) return denied;
      const c = state.characters[action.characterId]!;
      if (action.expectedVersion !== undefined && action.expectedVersion !== c.version) {
        return reject('stale_version', `versão atual é ${c.version}`);
      }
      const ch = action.changes;
      if(ch.attributes!==undefined)return reject('forbidden','use a distribuição ou evolução de atributos');
      if (ch.pathway !== undefined && ch.pathway !== c.pathway) return reject('forbidden', 'o Caminho é fixo');
      const masterOnly = ['name', 'pathway', 'attributes', 'maxHp', 'maxSanity'] as const;
      if (!isMaster && masterOnly.some((k) => ch[k] !== undefined)) {
        return reject('forbidden', 'jogadores só alteram PV, sanidade e notas públicas');
      }
      const maxHp = ch.maxHp ?? c.maxHp;
      const maxSanity = ch.maxSanity ?? c.maxSanity;
      const hp = ch.hp ?? Math.min(c.hp, maxHp);
      const sanity = ch.sanity ?? Math.min(c.sanity, maxSanity);
      if (hp > maxHp) return reject('invalid_state', `PV não pode passar de ${maxHp}`);
      if (sanity > maxSanity) return reject('invalid_state', `sanidade não pode passar de ${maxSanity}`);
      const changes = { ...ch };
      if (ch.maxHp !== undefined) changes.hp = hp;
      if (ch.maxSanity !== undefined) changes.sanity = sanity;
      return {
        ok: true,
        critical: false,
        event: { type: 'character.updated', payload: { characterId: c.id, changes } },
      };
    }

    case 'character.set_sequence':
      return reject('forbidden', 'use o preparo da poção para avançar');
    case 'faction.move': {
      if (!isMaster) return reject('forbidden','apenas o mestre conduz facções');
      const {kind, id, revision, ...fields} = action;
      const current = state.factions?.find(f=>f.id===id);
      if ((id && !current) || (current?.revision ?? 0)!==revision)
        return reject('invalid_state','a facção mudou, revise a situação');
      if (state.factions?.some(f=>f.id!==id && f.name.toLowerCase()===fields.name.toLowerCase()))
        return reject('invalid_state','use um nome distinto para esta célula');
      return {ok:true,critical:false,event:{type:'faction.moved',payload:{
        ...fields,id:id ?? ctx.newId(),revision:revision+1,
      }}};
    }
    case 'faction.publish': {
      if (!isMaster) return reject('forbidden','apenas o mestre publica');
      if (state.factions?.find(f=>f.id===action.id)?.revision!==action.revision)
        return reject('invalid_state','revise a facção antes de publicar');
      const {alias, contact, category, message, cost} = action;
      if (category==='Oferta' && !cost) return reject('invalid_state','informe o preço do favor');
      // ID público independente. Nunca propagar o objeto da facção.
      return {ok:true,critical:false,event:{type:'faction.published',payload:{
        id:ctx.newId(),alias,contact,category,message,replies:[],...(category==='Oferta'?{cost}:{}),
      }}};
    }
    case 'faction.reply':
    case 'faction.settle': {
      const {id}=action;
      const d=state.dispatches?.find(row=>row.id===id);
      if (action.kind==='faction.settle' && !isMaster) return reject('forbidden','apenas o mestre encerra');
      if (!d || d.promise || d.category!=='Oferta' || d.outcome) return reject('invalid_state','oferta indisponível');
      if (action.kind==='faction.settle')
        return {ok:true,critical:false,event:{type:'faction.settled',payload:{id,outcome:action.outcome}}};
      if (d.replies.length>=12 || d.replies.includes(action.response))
        return reject('invalid_state','resposta repetida ou limite de propostas atingido');
      return {ok:true,critical:false,event:{type:'faction.replied',payload:{id,response:action.response}}};
    }
    case 'clue.draft': {
      if (!isMaster) return reject('forbidden', 'apenas o mestre prepara pistas');
      const { title, origin, body } = action;
      return {
        ok: true,
        critical: false,
        event: { type: 'clue.drafted', payload: { id: ctx.newId(), title, origin, body } },
      };
    }
    case 'clue.reveal': {
      if (!isMaster) return reject('forbidden', 'apenas o mestre revela pistas');
      const clue = state.drafts?.find((d) => d.id === action.id);
      if (!clue) return reject('invalid_state', 'rascunho indisponível');
      return { ok: true, critical: false, event: { type: 'clue.revealed', payload: clue } };
    }
    case 'case.theory':
      return {
        ok: true,
        critical: false,
        event: { type: 'case.theorized', payload: { id: ctx.newId(), body: action.body, authorId: principal.userId } },
      };
    case 'case.next':
      if (!isMaster) return reject('forbidden', 'apenas o mestre abre uma sessão');
      if (action.session !== (state.session ?? 1)) return reject('stale_version', 'sessão já alterada');
      return { ok: true, critical: false, event: { type: 'case.started', payload: { session: action.session + 1 } } };
    case 'case.pressure':
      if (!isMaster) return reject('forbidden', 'apenas o mestre ajusta a pressão');
      return {
        ok: true,
        critical: false,
        event: { type: 'case.pressure_set', payload: { label: action.label, step: action.step } },
      };
    case 'acting.record':
    case 'acting.confirm':
    case 'potion.prepare':
    case 'potion.advance': {
      const denied = canControl(ctx, action.characterId);
      if (denied) return denied;
      if (!isMaster && action.kind !== 'acting.record') return reject('forbidden', 'apenas o mestre confirma');
      const c = state.characters[action.characterId]!;
      if (c.sequence !== 9 || !rules.paths.some((p) => p.name === c.pathway))
        return reject('invalid_state', 'requer um dos três Caminhos iniciais na Sequência 9');
      const characterId = c.id;
      const entries = c.journal ?? [];
      const marks = entries.filter((e) => e.reason);
      if (action.kind === 'acting.record') {
        const { session, scene, choice, principle } = action;
        if (session !== (state.session ?? 1)) return reject('stale_version', 'a sessão mudou');
        const normalize = (s: string) =>
          s
            .normalize('NFD')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
        if (!normalize(scene) || entries.some((e) => normalize(e.scene) === normalize(scene)))
          return reject('invalid_state', 'descreva uma situação diferente');
        return {
          ok: true,
          critical: false,
          event: {
            type: 'acting.recorded',
            payload: { characterId, entry: { id: ctx.newId(), session, scene, choice, principle } },
          },
        };
      }
      if (action.kind === 'acting.confirm') {
        const { entryId, reason } = action;
        const entry = entries.find((e) => e.id === entryId);
        if (!entry || marks.length >= rules.marks || marks.some((e) => e.session === entry.session))
          return reject('invalid_state', 'marca indisponível ou sessão já confirmada');
        return {
          ok: true,
          critical: false,
          event: { type: 'acting.confirmed', payload: { characterId, entryId, reason } },
        };
      }
      if (action.expectedVersion !== c.version) return reject('stale_version', 'a ficha mudou. Revise o preparo.');
      const prep = action.kind === 'potion.prepare' ? action : c.preparation;
      if (!prep) return reject('invalid_state', 'confirme a fórmula e os componentes');
      const { itemId, itemSeq, formula, ritual, completed } = prep;
      const it = state.items[itemId];
      if (!it || it.characterId !== c.id || it.rarity !== 'rare' || it.updatedSeq !== itemSeq || it.quantity < 1)
        return reject('stale_version', 'confira o lote raro no inventário');
      if (action.kind === 'potion.prepare') {
        return {
          ok: true,
          critical: false,
          event: {
            type: 'potion.prepared',
            payload: {
              characterId,
              preparation: { itemId, itemSeq, itemName: it.name, formula, ritual, completed: !!ritual && completed },
            },
          },
        };
      }
      if (marks.length < rules.marks || (ritual && !completed))
        return reject('invalid_state', 'digestão ou rito pendente');
      return {
        ok: true,
        critical: true,
        event: { type: 'potion.advanced', payload: { characterId, itemId, itemSeq } },
      };
    }

    case 'item.add': {
      const denied = canControl(ctx, action.characterId);
      if (denied) return denied;
      if (!isMaster && action.rarity !== 'common')
        return reject('forbidden', 'apenas o mestre concede itens raros ou artefatos');
      if ((action.rarity === 'artifact') !== !!action.artifact)
        return reject('invalid_state', 'artefatos exigem efeito, custo e contenção');
      if (state.items[action.itemId]) return reject('invalid_state', 'item já existe');
      return {
        ok: true,
        critical: false,
        event: {
          type: 'item.added',
          payload: {
            item: {
              id: action.itemId,
              characterId: action.characterId,
              name: action.name,
              quantity: action.quantity,
              rarity: action.rarity,
              ...(action.artifact ? { artifact: action.artifact } : {}),
            },
          },
        },
      };
    }

    case 'item.consume': {
      const it = state.items[action.itemId];
      if (!it) return reject('not_found', 'item não encontrado');
      const denied = canControl(ctx, it.characterId);
      if (denied) return denied;
      if (action.quantity > it.quantity) return reject('invalid_state', `quantidade disponível: ${it.quantity}`);
      return {
        ok: true,
        critical: it.rarity !== 'common',
        event: {
          type: 'item.consumed',
          payload: { itemId: it.id, characterId: it.characterId, quantity: action.quantity },
        },
      };
    }

    case 'item.transfer': {
      const it = state.items[action.itemId];
      if (!it) return reject('not_found', 'item não encontrado');
      const denied = canControl(ctx, it.characterId);
      if (denied) return denied;
      if (!state.characters[action.toCharacterId]) return reject('not_found', 'personagem de destino não encontrado');
      if (action.toCharacterId === it.characterId) return reject('invalid_state', 'origem e destino iguais');
      if (action.quantity > it.quantity) return reject('invalid_state', `quantidade disponível: ${it.quantity}`);
      const partial = action.quantity < it.quantity;
      return {
        ok: true,
        critical: it.rarity !== 'common',
        event: {
          type: 'item.transferred',
          payload: {
            itemId: it.id,
            fromCharacterId: it.characterId,
            toCharacterId: action.toCharacterId,
            quantity: action.quantity,
            newItemId: partial ? ctx.newId() : null,
          },
        },
      };
    }

    case 'log.add':
      return {
        ok: true,
        critical: false,
        event: {
          type: 'log.added',
          payload: { entry: { id: ctx.newId(), authorId: principal.userId, body: action.body } },
        },
      };

    case 'master.note': {
      if (!isMaster) return reject('forbidden', 'apenas o mestre');
      if (action.characterId && !state.characters[action.characterId])
        return reject('not_found', 'personagem não encontrado');
      return {
        ok: true,
        critical: false,
        event: {
          type: 'master.note_added',
          payload: { note: { id: ctx.newId(), characterId: action.characterId, body: action.body } },
        },
      };
    }
  }
}
