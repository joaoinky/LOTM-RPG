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

## Recuperação, formação e oficina

- `archive.restore` exige mestre e campanha sem eventos diferente da origem. A decisão privada `archive.restored` recria o estado com novos IDs, sem autoria antiga nem controle herdado. A réplica de jogador recebe snapshot filtrado. O formato JSON `mesa-lotm/1` é validado pelo cliente e Worker. O seletor limita a importação a 1 MiB e o Worker permite mensagens maiores que o limite comum apenas ao mestre. O DO grava atomicamente o estado, o marcador privado `archive.checkpoint` e uma impressão SHA-256 da ação para reconhecer reenvios. O RPC grava o checkpoint obrigatório, o marcador e as projeções na mesma transação. Até confirmar, a sala recusa novas alterações. Clientes recebem snapshots por papel. Eventos antigos de restauração continuam legíveis.

O projeto usa new_sqlite_classes. A [documentação Cloudflare](https://developers.cloudflare.com/durable-objects/platform/limits/) indica 8 MB por chave e valor combinados e 32 MiB por mensagem WebSocket recebida. O teto de 128 KiB pertence ao backend KV antigo. Reservamos margem para a serialização do estado e o crescimento posterior. A importação valida tamanho do arquivo e JSON normalizado até 1.048.576 bytes, com até 1.024 bytes adicionais no transporte para o envelope. O arquivo não é assinado ou criptografado. Use fonte confiável. `character.assign` exige mestre, versão atual e novo controlador ativo ou nulo.
- Após um ack com sequência reservada, o cliente reconcilia o avanço persistido por welcome, snapshot, synced e persisted. O acompanhamento pendente vive na aba. Um recarregamento completo exige conferir o estado.
- `pilot.load` instala uma única vez na campanha sem eventos. `plan.save` usa próxima revisão e gera `plan.saved` privado, como a carga inicial. `clue.edit` gera `clue.edited` privado. A publicação crítica `scene.publish` verifica revisão e emite só a cena pública. `session.recap` exige mestre, sessão corrente e revisão seguinte. `session.recapped` mantém a última versão pública por encontro no estado.
- As operações `career.start`, `career.study`, `career.propose`, `career.review` e `career.condition` exigem versão atual e geram `career.updated` público. O controlador pode planejar e propor. Formação inicial, aprovação crítica e condição exigem mestre. `favor.accept` e `favor.resolve` são ações críticas do mestre que geram `favor.updated` público na oferta.
- GET /api/campaigns/:id/toolkit exige mestre ativo e responde sem cache. Ensaio e prévia do copiloto não emitem eventos. O kit usa master.note apenas quando a pessoa guarda conteúdo em notas privadas.

## Distribuição de atributos

`character.create` aceita distribuição completa ou objeto vazio para decisão posterior. O servidor rejeita alteração genérica de atributos. `attributes.assign` é uma ação crítica única do controlador ou mestre com versão atual. Em fichas legadas, números anteriores seguem em career.legacy. `attributes.grow` exige mestre, justificativa e marco disponível. Ambas geram `attributes.set` público. A réplica e o checkpoint conservam a aprovação e o histórico. Não é necessária migração SQL.
