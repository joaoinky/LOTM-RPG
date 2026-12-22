# Protocolo WebSocket v1

Fonte da verdade: `src/shared/protocol.ts` (tipos + validação zod) e `src/shared/state.ts` (eventos).

## Conexão
1. `POST /api/campaigns/:id/ticket` com `Authorization: Bearer <access_token do Supabase>` → `{ ticket, role, wsPath }`.
2. `GET wsPath?ticket=…` (upgrade). Ticket: HMAC, 30 s, uso único.
3. Servidor envia `welcome {campaignId, userId, role, connectionId, serverSeq, lastPersistedSeq}`.
4. Cliente envia `sync {lastSeq}` → servidor responde com eventos `(lastSeq, serverSeq]` + `synced`, ou `snapshot` (cliente divergente, muito atrasado ou eventos já podados).

## Cliente → servidor
| type | campos |
|---|---|
| `sync` | `lastSeq` |
| `action` | `actionId` (UUID, reutilizado em reenvios), `campaignId`, `action` |
| `ping` | `t?` |
| `reauth` | `token` (novo JWT após expiração) |

Ações: `character.create` (mestre), `character.update` (dono: PV/sanidade/notas; mestre: campos editáveis, exceto Caminho; `expectedVersion?`), `character.set_sequence` (legado, recusada; eventos antigos continuam legíveis), `item.add` (dono: comum; mestre: qualquer), `item.consume` / `item.transfer` (dono ou mestre; crítica se raro/artefato), `log.add` (qualquer participante), `master.note` (mestre, secreta).

## Servidor → cliente
| type | significado |
|---|---|
| `event` | `{event: envelope, durability: durable_local \| pending_db}` |
| `tick` | `{seq}` — evento invisível para este papel (mantém a sequência contínua) |
| `ack` | `{actionId, status: applied \| committed \| pending \| rejected, seq?, code?, retryable?, duplicate?}` |
| `persisted` | `{upToSeq}` — Supabase confirmou até aqui |
| `persist_status` | só mestre: banco indisponível / recuperado |
| `presence` | participantes e nº de conexões |
| `snapshot`, `synced`, `welcome`, `pong`, `reauth_ok`, `error` | ver código |

Envelope: `{v:1, seq, eventId, actionId, campaignId, actorId, type, visibility, payload, ts}`.

Códigos de rejeição: `invalid_message, unsupported_version, wrong_campaign, forbidden, not_found, invalid_state, stale_version, action_id_conflict, auth_expired, access_revoked, persistence_unavailable, internal`.

Códigos de fechamento: `4003` acesso revogado (cliente não reconecta); `4001` heartbeat (cliente reconecta).

## Investigação e atuação

- `clue.draft` gera `clue.drafted` com visibilidade master. Somente o mestre usa `clue.reveal`. O evento público `clue.revealed` inclui a pista completa e retira o rascunho. `case.theory` é pública e separada de `log.add`.
- O mestre usa `case.pressure` para o relógio e `case.next` com a sessão corrente para abrir a próxima. O padrão de snapshots antigos é sessão 1.
- `acting.record` exige controle da ficha e sessão corrente. `acting.confirm` exige mestre, entrada e motivo. A marca conta para a sessão de origem.
- `potion.prepare` exige mestre, versão da ficha e updatedSeq do lote raro. `potion.advance` revalida tudo sob o bloqueio do coordenador. O evento crítico único `potion.advanced` atualiza a ficha e consome uma unidade. Ambas as projeções seguem na mesma chamada transacional de persistência. Os campos extras do diário e preparo são reconstruídos por eventos e checkpoints, não pela tabela characters isolada.
- Para histórico, snapshots e RLS valem as regras de visibilidade acima. Nenhum cliente antigo deve permanecer ativo durante a atualização conjunta do Worker e do frontend.

Para novos artefatos, `item.add` exige `artifact` com `effect`, `cost` e `containment` públicos. O cartão acompanha o evento e o checkpoint. A ativação narrativa não consome a peça automaticamente.

`GET /api/campaigns/:id/artifacts` exige autenticação e participação ativa como mestre. Resposta sem cache. A seleção só existe na interface do mestre. Atribuir usa o mesmo `item.add` manual com ID de exemplar novo, nome público e os três campos públicos. IDs do acervo, aliases, fontes, capítulos e sugestões não são enviados pela ação. Sem nova tabela ou alteração de eventos.

## Facções

GET /api/campaigns/:id/factions exige mestre ativo da campanha e responde sem cache. faction.move exige revisão 0 na criação ou a revisão vigente para editar. faction.moved tem visibilidade master. A projeção pública omite factions e moves (últimos 60 movimentos). faction.publish verifica a revisão e gera um comunicado público independente, sem referência ao ID privado. faction.reply registra até 12 propostas distintas por oferta. faction.settle é exclusivo do mestre e fecha a oferta. Publicações são históricas. Respostas e consequências não alteram fichas. As coleções são opcionais em checkpoints antigos. O catálogo é carregado em memória só na consulta do mestre.

## Guias

O fragmento `#/c/{id}/{seção}/guia` pertence ao cliente. Mudar de seção não abre outra conexão. A autorização é feita no Worker a cada GET em `/api/campaigns/:id/manual` ou `/api/campaigns/:id/prompt`. Ambos exigem mestre ativo, retornam JSON com texto estático e Cache-Control no-store. Não há campanha embutida no documento. Nenhuma migração SQL nova. O repositório contém documentação pública com spoilers, independente dos controles da aplicação.
