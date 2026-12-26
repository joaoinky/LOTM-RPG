# Mesa LOTM — infraestrutura em tempo real

## Primeira investigação

- [Guia do mestre e piloto O Turno das 00h13](docs/MESTRE.md) — sessão zero, roteiro de 40 a 50 minutos, custos e desfechos.
- [Pacote copiável para consultoria com IA](docs/MESTRE-IA.md) — uso privado do mestre, sem envio automático. Ambos os guias contêm a solução do caso.

Crie a campanha, convide o grupo e escolha Vidente, Espectador, Insone ou investigador sem poção. Guarde as pistas no dossiê e revele apenas o que foi descoberto. Separe hipóteses do registro de fatos. O diário é público. O avanço 9 → 8 exige três marcas de sessões distintas, preparo do mestre e uma unidade de lote raro. A confirmação consome o lote e muda a Sequência na mesma operação. A ficha conserva a capacidade inicial e acrescenta Palhaço, Telepatista ou Poeta da Meia-Noite conforme o Caminho. O novo conteúdo é salvo em eventos e checkpoints pelo esquema existente. Atualize cliente e Worker juntos. Clientes anteriores não interpretam os novos eventos.

### Interface da mesa

A campanha em branco abre na Cena. O Turno das 00h13 abre no Painel do mestre com roteiro privado. Em Oficina do mestre revise a prévia antes de publicar, experimente o Ensaio, adapte um módulo de Biblioteca ou Improviso, feche com um resumo e retome pela Cena. O Copiloto monta uma prévia editável com campos escolhidos pelo mestre. Só a pessoa decide se vai compartilhar a cópia. Ao mudar `src/worker/toolkit.json`, rode `npm run guides`.

Em Fichas → Formação o mestre combina o ofício inicial com cada pessoa. O jogador distribui seis pontos na ficha ou o mestre define os valores na criação. Treino, demonstração e avaliação permitem avançar em Perícia, Influência e Equipamento com ou sem poção. Facções podem cobrar compromissos nas sessões seguintes.

Em **Painel do mestre → Backup e controle**, baixe o backup depois da confirmação do banco. Contém segredos e identificadores. Guarde em segurança. Para restaurar crie outra campanha em branco, abra o painel antes da primeira ação, selecione um arquivo confiável de até 1 MiB e confira a prévia. Não se transfere participação. Confira o conteúdo antes de distribuir o novo convite e reatribuir fichas. Mantenha o original. É uma cópia do estado atual com os históricos retidos, sem os eventos antigos completos.

 A barra de seções funciona com toque ou Tab e Enter. **Guia básico** abre uma página ilustrada com retorno à mesma seção. O mestre encontra o manual e o prompt no fim do guia da sala. Copiar o prompt não envia dados. O app não chama serviços de IA. [Direção visual e prévias locais](docs/VISUAL.md) · [sistema de design](DESIGN.md).

### Facções e contatos

Em uma sessão como mestre, abra **Conduzir facções**. Ative um modelo ou crie uma instituição, selecione-a em **Facção em cena** e publique apenas o texto aprovado. Consulte [o caso do recibo duplicado](docs/MESTRE.md#facções-na-estação--adaptação-original). Sem migração SQL adicional. Atualize Worker e interface juntos e recarregue clientes antigos. Rode `npm run guides` ao alterar `src/worker/factions.json`, depois `npm run check` e `npm run test:e2e`.

### Acervo do mestre

Em **Acervo**, abra o catálogo com spoilers, procure um registro e monte o cartão público para uma ficha. A consulta usa o Worker local ou hospedado. O arquivo de referência fica fora do bundle da interface. Veja a [auditoria do Livro 1 e suas pendências](docs/ACERVO.md) antes de assumir que uma classificação foi confirmada. O guia inclui apenas a versão e a cobertura do acervo.

### Como atualizar as regras

1. Na mesma mudança, ajuste a versão e os dados de [rules.json](src/shared/rules.json), as validações, a interface e as regressões. As fichas e o servidor usam essa fonte para os Caminhos e o número de marcas.
2. Revise os exemplos, fontes, política de spoilers e procedimentos em [MESTRE.md](docs/MESTRE.md) e [IA-FONTE.md](docs/IA-FONTE.md). Atualize o protocolo se houver eventos novos.
3. Rode `npm run guides`, revise e inclua os dois guias e o arquivo gerado `src/worker/manuals.json` juntos. Revise também os passos ilustrados em `src/web/Guide.tsx`. Edite as fichas em `rules.json`. O gerador atualiza o bloco entre os marcadores `cards` do guia humano e acrescenta à versão um identificador derivado do conteúdo das regras. Rode `npm run check` e `npm run test:e2e`. A verificação compara o pacote inteiro com as fontes. A revisão humana continua necessária para detectar regras alteradas apenas no código.


RPG de mesa presencial (Lord of the Mysteries): cada participante usa o próprio celular/computador.

**Arquitetura**

```
Navegador (React/Vite)
  ├─ lê dados permanentes direto do Supabase (protegido por RLS)
  └─ POST /api/campaigns/:id/ticket  →  WebSocket /api/campaigns/:id/ws?ticket=…
                                          │
Cloudflare Worker (src/worker/index.ts) ─┤ valida JWT do Supabase, participação, ticket
                                          ▼
Durable Object CampaignRoom (1 por campanha, SQLite, WebSocket Hibernation)
  ├─ autoridade do estado da sessão, ordem total de eventos (seq)
  ├─ valida permissões/regras (src/worker/engine/decide.ts)
  ├─ grava evento+estado de forma atômica no storage durável ANTES de responder
  ├─ distribui eventos filtrados por papel (segredos só para o mestre)
  └─ outbox durável → Supabase (RPC persist_session_batch), alarme com backoff
Supabase PostgreSQL + Auth (supabase/migrations)
```

Supabase Realtime **não** é usado: toda comunicação em tempo real passa pelo Durable Object.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `src/shared/state.ts` | modelo de estado + redutor determinístico (`applyEvent`, `replay`, `viewFor`) |
| `src/shared/protocol.ts` | protocolo WebSocket v1 tipado e validado com zod |
| `src/worker/engine/hub.ts` | núcleo da sessão: seq, idempotência, outbox, sync/snapshot, revogação |
| `src/worker/engine/decide.ts` | permissões e regras de jogo no servidor |
| `src/worker/campaign-room.ts` | Durable Object (adaptador do hub, hibernação, alarmes, tickets de uso único) |
| `src/worker/auth.ts` | verificação de JWT (JWKS/ES256 ou HS256 legado) e tickets HMAC |
| `src/worker/supabase.ts` | gateway PostgREST com classificação de erros |
| `src/web/realtime/client.ts` | cliente: reconexão com backoff+jitter, buffer de ordem, reenvio idempotente |
| `supabase/migrations/*.sql` | esquema, RLS e RPCs (versionadas, não destrutivas) |
| `test/` | testes unitários, SQL (PostgreSQL real via PGlite) e integração no runtime real (workerd/Miniflare) |

## Protocolo (v1)

Todas as mensagens têm `v: 1` e `type`. Detalhes em `docs/PROTOCOL.md`.

Cliente → servidor: `sync {lastSeq}`, `action {actionId, campaignId, action}`, `ping`, `reauth {token}`.
Servidor → cliente: `welcome`, `snapshot`, `event {event, durability}`, `tick {seq}`, `synced`, `ack`, `persisted {upToSeq}`, `persist_status`, `presence`, `pong`, `error`.

Envelope de evento: `{ v, seq, eventId, actionId, campaignId, actorId, type, visibility, payload, ts }`.

## Política de confirmação

| Classe | Exemplos | Comportamento |
|---|---|---|
| Reversível | PV, sanidade, notas, item comum, pistas | Gravada atomicamente no storage durável do DO → `ack applied`. Vai ao Supabase pela outbox; quando confirma, todos recebem `persisted {upToSeq}`. Se o banco cair, continua aceitando (a fila é durável, sobrevive a reinícios). |
| Crítica | mudar Sequência, consumir item raro/artefato, transferir raro/artefato | Exige banco acessível e sem pendências **antes**; se não, `rejected persistence_unavailable` (nada muda, pode repetir com o mesmo actionId). Depois de aplicada, só vira `committed` quando o Supabase confirma; se a resposta se perder, fica `pending` e o cliente recebe `ack committed` assim que a outbox confirmar. |

Nunca se indica sucesso definitivo sem confirmação. Operações pendentes nunca ficam só na memória: estão no storage do DO.

## Segurança

- **JWT do Supabase no Worker**: `jose` verifica assinatura (JWKS em `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`, ou HS256 se `SUPABASE_JWT_SECRET` existir), `exp`, `iss = <SUPABASE_URL>/auth/v1`, `aud = authenticated`, `role = authenticated`.
- **Acesso ao DO**: o DO não é acessível pela internet. O Worker valida JWT + participação (`get_membership`) e emite um ticket HMAC de 30 s; no upgrade, o Worker valida o ticket e repassa a identidade ao DO, que impede reuso do ticket (nonce). Papel e ator vêm do servidor, nunca do cliente.
- **Expiração/revogação**: o DO bloqueia ações após o `exp` do JWT até `reauth`; revalida a participação a cada 60 s; o endpoint `/revoke` (só mestre) derruba conexões na hora.
- **Segredos do mestre**: eventos `visibility: master` viram `tick` para jogadores; snapshots de jogadores vêm com `masterNotes: []`; no banco, `master_notes` e eventos secretos têm RLS só para o mestre; checkpoints são só para `service_role`.
- **RLS**: jogadores só leem campanhas das quais participam; nenhuma escrita de estado de jogo pelo cliente (só pelo DO via service_role).
- A secret key do Supabase fica só como secret do Worker. `/api/config` expõe apenas URL e chave publicável.

## Recuperação de falhas

Queda de WS → reconexão com backoff exponencial e full jitter; `sync {lastSeq}` devolve os eventos faltantes ou um snapshot. Eventos fora de ordem ficam em buffer; lacuna persistente dispara nova sincronização. Ações sem ack são reenviadas com o mesmo `actionId` (idempotência por `op:<actionId>` no DO e `unique(campaign_id, action_id)` no banco). Reinício/hibernação do DO → estado relido do storage durável; storage perdido → checkpoint + eventos do Supabase. Supabase fora → outbox durável com retry por alarme; o mestre recebe `persist_status`. Vários dispositivos do mesmo usuário recebem os mesmos eventos (presença conta conexões). Cliente com versão divergente (à frente do servidor) recebe snapshot. Atualização com `expectedVersion` antiga → `stale_version`; no banco, `updated_seq` impede que dados antigos sobrescrevam novos.

## Rodar localmente

Use Node.js 22.17+ da linha 22, 24.x ou 26+ e npm (requisito do Chromium de testes). A validação local foi feita com Node 26.15.1 e npm 12.2.3. O Wrangler, o Vite e o Vitest vêm com o projeto.

```bash
npm ci
npm run dev
```

Abra http://127.0.0.1:8787. O Worker local serve a interface e a API. Sem configuração, a página orienta a preencher as variáveis. Para usar login, campanhas e salas, siga estes passos.

1. Prepare um Supabase de desenvolvimento separado seguindo a seção Supabase. Aplique as três migrações em ordem (schema, RLS e RPC).
2. Se ainda não houver arquivo local, execute `cp -n .dev.vars.example .dev.vars`. Defina `ENVIRONMENT=local`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` do mesmo projeto. Mantenha a chave secreta só no Worker. Para tokens legados HS256, configure também `SUPABASE_JWT_SECRET`.
3. Reinicie `npm run dev`. Para atualização automática do frontend, mantenha o Worker aberto e rode `npm run dev:web` em outro terminal. Acesse http://localhost:5173. O Vite encaminha HTTP e WebSocket de `/api` à porta 8787. Autorize a origem usada nos redirecionamentos do Supabase Auth.

O script de desenvolvimento seleciona explicitamente o ambiente `local`. O comando avulso `wrangler dev` usa a configuração de produção da raiz. Os Durable Objects locais persistem em `.wrangler/state`. O destino do banco depende da URL em `.dev.vars`.

### Diagnóstico

- `GET /api/health` deve retornar HTTP 200 e o ambiente local. Confirma que o Worker responde, sem consultar o banco.
- `GET /api/config` retorna 503 quando uma variável obrigatória está vazia ou ausente. HTTP 200 confirma presença dos campos. Valores de exemplo ou chaves inválidas ainda podem falhar no login ou ao acessar campanhas.
- Se o login funcionar e as campanhas falharem, confira as três migrações e se as chaves pertencem ao projeto configurado.

## Testes

Após instalar as dependências, execute na raiz. A suíte usa PGlite e Miniflare locais, dispensa credenciais reais e precisa da porta 18787 livre.

```bash
npm run check             # TypeScript, suíte completa e build sem publicar
npm run typecheck         # Worker e interface
npm test                  # todos os testes
npm run db:test           # migrações em PostgreSQL via PGlite
npm run test:integration  # Worker, Durable Object e WebSockets
npm run build             # Vite seguido de Wrangler em dry-run
```

Cobertura dos requisitos: `test/engine.test.ts` (1–10 + cinco clientes), `test/integration.test.ts` (runtime real: cinco clientes por WebSocket, tickets, segredos, reinício, revogação), `test/sql.test.ts` (RLS, idempotência, ordem, guarda de versão), `test/auth.test.ts` (JWT/tickets).

### Teste de navegador local

Execute `npm run test:e2e` na raiz após `npm ci`. A suíte é separada de `npm run check`. O Chromium empacotado foi testado em Linux x64. Reserve as portas 14173 (Vite Preview) e 18788 (Miniflare) no loopback. O comando recompila a interface e o Worker em dry-run e fecha os processos ao final.

- O Playwright abre dois contextos isolados. O mestre cria uma campanha, copia o convite e o jogador entra. O teste verifica se o dono da ficha pode ser escolhido sem recarregar e se as mensagens chegam nos dois sentidos.
- Uma nota privada aparece para o mestre. O teste procura o texto nos quadros WebSocket recebidos pelo jogador e na página recarregada. Também confere eventos no PostgreSQL, reinicia o Worker sem reaproveitar o estado local do Durable Object, espera a reconexão, envia outra pista e atribui um personagem ao jogador.
- O frontend compilado, o SDK Supabase, o Worker, o Durable Object, os WebSockets e as migrações SQL com RLS são reais. O banco é PGlite em memória. As rotas necessárias de Auth e PostgREST são simuladas com identidades sintéticas. Nenhuma conta externa é necessária. Esse teste não valida o serviço hospedado, renovação de sessão ou entrega de e-mails.
- O Miniflare de testes usa a data de compatibilidade 2026-07-01 como na integração. A configuração do Wrangler usa 2026-10-01.

O cenário usa dois contextos móveis de 320 × 640 px com toque. Simula o cadastro com e sem sessão imediata, falha ao buscar a campanha e convite incorreto. Confere a recuperação, a atribuição explícita da ficha e a inclusão de um item pelo jogador. Na sala final verifica largura, altura dos botões e presença de rótulos em campos. Essas verificações não cobrem leitores de tela nem aparelhos físicos.

### Validação manual com Supabase hospedado

Use um projeto de desenvolvimento isolado, com as migrações aplicadas e a origem de teste autorizada no Auth. Evite dados pessoais e credenciais de produção.

1. Em dois perfis de navegador, cadastre contas de teste distintas. Se a confirmação estiver ativa, abra o e-mail no perfil correspondente, confirme o retorno à origem correta e entre.
2. Como mestre, crie a campanha, copie o convite e envie ao jogador. No segundo perfil, entre com o código. Confira se o nome aparece no seletor do mestre sem recarregar.
3. Escolha o jogador em **Quem controla a ficha?**, crie a ficha e adicione um item pelo segundo perfil. Confira o item e a pista pública nas duas telas, e uma nota privada apenas na do mestre.
4. Aguarde **tudo salvo**, recarregue e confira o histórico. Interrompa e retome a conexão do jogador. Confira a volta de **ao vivo** e envie outra pista. Verifique também a renovação da sessão após expirar o token.

## Supabase

1. Crie o projeto (plano free). Em **Authentication → URL Configuration**, coloque a URL do Worker como Site URL.
2. Aplique as migrações em ordem (`supabase/migrations/`) pelo SQL Editor ou `supabase db push`.
3. Em **Project Settings → API Keys** copie a URL, a *publishable key* (pública) e a *secret key* (secreta).

## Cloudflare

1. Ajuste `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` em `wrangler.jsonc` (valores públicos).
2. Defina o segredo: `npx wrangler secret put SUPABASE_SECRET_KEY` (ou no dashboard: Worker → Settings → Variables and Secrets → Add → Secret).
3. Deploy: `npm run deploy:production` — ou conecte o repositório no Workers Builds (build: `npm run build:web`, deploy: `npx wrangler deploy`).
4. Staging separado: `npx wrangler deploy --env staging` com outro projeto Supabase.

Logs: Workers Logs (observability habilitado), em JSON (`outbox.persist_failed`, `membership.revoked`, etc.).

## Limitações conhecidas

- Com o banco fora do ar por muito tempo, ações críticas ficam bloqueadas (por desenho) e a revalidação periódica de participação usa o último valor conhecido (a revogação imediata pelo endpoint continua funcionando).
- Para jogadores, a existência (não o conteúdo) de eventos secretos é visível como `tick`.
- Sem limitação de taxa por usuário ainda; mensagens >64 KB são recusadas.
- Esta versão termina na passagem para 8. Instabilidade e contenção continuam sob condução do mestre. Não há segredos individuais nem automação de IA.
