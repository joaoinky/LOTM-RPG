# Traço & Hierarquia

A sala abre uma seção por endereço. Use `#/c/{id}/dossie` ou acrescente `/guia`. A ajuda mantém os formulários da sala montados. Guarde o texto antes de recarregar, trocar de campanha, de ferramenta da Oficina ou sair da conta.

## Origem e limites

As sete gravuras em `src/web/public/gravuras` foram geradas com ImageGen para a Mesa, revistas e exportadas em WebP a 1152 × 768 e 600 × 400. São criações originais. Não representam material oficial, retratos dos jogadores nem documentos do caso. Os anexos de referência privados não são distribuídos.

| Motivo | Uso e limite |
| --- | --- |
| tingencampanha | Paisagem de entrada, capas e ambiente genérico. Não determina onde fica uma campanha. |
| tingen-estacao | Cena com estação, ferrovia ou plataforma no local publicado. O mostrador não define a hora do jogo. |
| ficha-personagem | Estudo anônimo de época para Fichas. O nome e o ofício vêm da ficha. |
| dossie-evidencia | Exemplo de manuseio de um documento. A mesa só recebe pistas reveladas. |
| oficina-mestre | Ordenação de cartões em branco. Conteúdo e ordem das cenas ficam a cargo do mestre. |
| faccoes | Instituições no largo. Nenhum prédio identifica uma organização real da mesa. |
| acervo | Gaveta de custódia. Os objetos genéricos não reproduzem registros do catálogo. |

Os ícones, pictogramas e livro de Fatos são desenhos SVG próprios em `Print.tsx`. Os guias usam matrizes vetoriais próprias em `Etching.tsx`. A coleção anterior de selos em WebP, também original de ImageGen, fica no histórico visual do projeto. Nenhuma imagem controla uma ação. Consulte [DESIGN.md](../DESIGN.md) para as escolhas de escala, tipos e contraste.

## Marca e redução

O Lampião de Tingen é um desenho vetorial original da Mesa LOTM, construído com curvas e recortes em `src/web/Identity.tsx`. A referência é o lampião na gravura da entrada. A estrela no vidro sugere a presença do extraordinário na vida comum. A marca não representa um emblema oficial de personagem, Igreja ou organização da obra.

Nos ensaios em tamanhos reais, a chave lunar perdeu definição nos dentes ao encolher, e o livro aberto se aproximou demais do símbolo de ajuda. O lampião preservou a silhueta na barra e na capa. Em `src/web/public/lampiao.svg`, a versão para aba usa um fundo próprio, alarga o vão do vidro e retira os arcos. Para reuso, consulte [tamanhos, paleta e estados](../DESIGN.md#lampião-de-tingen).

## Fontes, licença e manutenção

A [Newsreader da Production Type](https://productiontype.com/font/newsreader) veio dos [TTFs variáveis de Google Fonts](https://github.com/google/fonts/tree/main/ofl/newsreader). A Source Sans 3 local veio de Fontsource. As licenças SIL OFL de ambos os projetos acompanham os WOFF2 em `src/web/public/tipos`. O navegador só faz requisições locais para as fontes. A romana e a sans usam preload e as três faces usam swap. A pilha reserva Georgia ou a serif disponível para prosa e a família do sistema para controles. A síntese de peso e estilo está desligada.

A prova usou a mesma Cena com “Estação de Tingen · Às 00h13”, o mesmo prontuário e uma pista no Dossiê. Mudou apenas a família de leitura, com peso 540 no título e 430 na prosa. Source Sans 3 permaneceu nos controles. Primeiro usamos 44 e 20 px. Depois medimos a altura da tinta de H e x no Chromium a 3× e ajustamos em passos de 0,25 px até chegar a 30,67 e 9,33 px. Valores específicos desse ensaio, sem multiplicador global.

| Família | Título / prosa ajustados (px) | Observação editorial |
| --- | --- | --- |
| Fraunces | 44 / 20 | Serifa expressiva, manchas mais pesadas em parágrafos e títulos longos. |
| Newsreader | 44,25 / 21,5 | A pergunta e o texto corrido continuam distintos com uma família. O itálico distingue a assinatura. |
| Source Serif 4 | 46 / 20 | Leitura regular, título mais discreto junto à gravura. |
| Bodoni Moda | 41 / 20,25 | Contraste forte com filetes delicados demais para o papel de leitura sobre carvão. |

**Arquivos entregues.** Os blobs Git dos originais de Newsreader são `ad4a9a8c44ec328c80b61c773f1ba02f6b5ed292` (romana) e `d25879656a601d44c49836f9e773d100190c62e1` (itálica). Para refazer o recorte com FontTools, selecione U+0020–007E, 00A0–00FF, 0152–0153, 0178, 0300–030C, 0327, 2000–206F, 20AC, 2122 e 2212. Preserve recursos padrão, pnum, tnum, onum e case quando disponíveis. Use `instantiateVariableFont` nos intervalos abaixo, reaplique o subconjunto sobre o mapa resultante e comprima em WOFF2. Alterações no repertório exigem nova prova de nomes acentuados e sinais.

| Arquivo | Eixos conservados | Bytes |
| --- | --- | ---: |
| newsreader-opsz-wght | opsz 12–60, wght 400–650 | 93.756 |
| newsreader-italic-opsz | opsz 12–48, itálico 460 | 64.164 |
| source-sans-3-latin-wght-normal | wght 200–900 | 28.980 |

O conjunto pesa 186.900 bytes. Antes da troca, as duas faces somavam 63.968 bytes. Source Sans 3 fornece algarismos alinhados e tabulares por padrão e expõe a variante proporcional. Confira a largura renderizada de 0 a 9 na ficha. O CSS usa `font-optical-sizing: auto` e respeita os limites de cada eixo. Para revisar os binários, rode `python3 scripts/fontes.py` com FontTools e Brotli disponíveis. Essa auditoria é opcional e a aplicação independe de Python.

**Contraste.** Cálculo WCAG em fundos opacos. Texto sobre carvão 14,81:1, apoio sobre painel 8,60:1, alerta sobre painel 7,81:1, procedência sobre papel 6,46:1, tinta no botão 9,86:1 e borda sobre superfície secundária 4,08:1. O foco atinge 11,74:1 no painel e 7,14:1 na capa de papel. O lampião em latão sobre carvão atinge 10,42:1.

## Referências de leitura

- [Livro 1, cap. 1](https://www.webnovel.com/book/11022733006234505/31208015751346911) e [cap. 17](https://www.webnovel.com/book/11022733006234505/31208764703047427) para luz carmesim, fachada e acesso reservado. [Cap. 54](https://www.webnovel.com/book/11022733006234505/31623450237921123) para a conversa de consulta.
- The Metropolitan Museum of Art, [estudo heráldico britânico do século XIX](https://www.metmuseum.org/art/collection/search/387632), ornamentos vegetais ao redor de uma figura central, e [ex-líbris de M. Ogle](https://www.metmuseum.org/art/collection/search/821782), gravura britânica.

## Conferência

Rode `LOTM_PREVIEW=1 LOTM_PREVIEW_DIR="$(mktemp -d)" npm run test:e2e` no Linux para capturar a campanha fictícia. As capturas são opcionais e ficam fora do Git. Não use dados reais. Para testar, entre por teclado, navegue, preencha uma pista privada e volte da ajuda sem perder o texto. Verifique a separação entre papéis antes de projetar qualquer tela.

As seis vinhetas de ScenePrint.tsx são desenhos originais em SVG feitos para a Oficina. Usam linha de latão sobre tinta escura e uma lua carmesim. Os textos e figuras representam cenas modulares de mesa, sem material gráfico oficial.
