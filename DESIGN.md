# Traço & Hierarquia

## O que se pode reutilizar

Comece por uma frase que a pessoa consegue completar depois de olhar a tela. Na Cena, “estamos em ___, precisamos decidir ___ e arriscamos ___”. Faça o teste novamente com a arte desligada.

1. **Agora.** Dê o espaço principal a uma pergunta ou tarefa e a uma ação forte. Exiba riscos e efeito de condições antes de pedir uma escolha.
2. **Contexto.** Aproxime a fonte do dado e sua consequência. Mantenha local, situação e ação da personagem no mesmo campo de leitura. Alinhe valores comparáveis e use números tabulares.
3. **Consulta.** Reserve detalhes para uma aba, capítulo ou expansão nativa que possa ser aberta com teclado. Trocar de área mantém a conexão. Uma ação privada exige autorização independente da apresentação.

Em uma página de leitura, prefira um título, uma medida de texto e respiro. Em tarefas de edição, identifique o objeto antes dos controles. Em catálogos, alinhe os filtros e separe consulta de publicação. Repetir essas relações dá unidade a layouts diferentes.

### Escala e componentes

- `styles.css` define a estrutura. Unidade de 4 px, passos de 8, 12, 16, 24, 32, 48 e 64 px. `--gap` e `--gutter` variam com a janela. Até 1184 px úteis. Na Cena, 7 de 12 colunas para a narrativa, 5 para a decisão. Até 760 px cada bloco usa as quatro colunas, em ordem de leitura. Nenhum texto essencial usa reticências ou altura fixa.
- `--serif` em aberturas e títulos locais de 22 a 28 px. `--sans` em controles de 16 px, texto de 17 px e apoio de 15 px. Medida de 69 caracteres como referência. Maiúsculas só em legendas curtas. Verifique “pressão”, “vínculo”, “hipótese”, “Sequência” e nomes compostos.
- `Icon` é linha óptica de 20 px com texto adjacente. `Emblem` é desenho distinto de 48 a 64 px. `Plate` traz gravura editorial responsiva com largura intrínseca e proporção declaradas. O erro de imagem remove a gravura e mantém o texto. Atributos essenciais ficam no HTML. Nunca derive um endereço de imagem de um segredo.
- `.primary` conduz à tarefa imediata. `.switch` e `.desk` exibem a seleção com traço e `aria-pressed`. A navegação usa links e `aria-current`. Indique perigo por texto e sinal. Dê pelo menos 44 px de altura aos comandos, inclusive no telefone. Links no fluxo de uma frase seguem a altura de leitura.
- Use foco visível, agrupamentos nativos, estados de envio e feedback explícito sobre o que foi salvo. O desenho é estático, inclusive para quem pede redução de movimento.

### A voz das letras

O tamanho e a forma devem dizer quem está falando. O título situa. A pergunta pede uma decisão. A passagem seguinte se lê em voz alta. O texto de operação permite agir. Num teste rápido, cubra as cores e confira se ainda é possível distinguir essas funções.

| Função no código | Corpo de referência em px¹ | Uso |
| --- | --- | --- |
| `--brand` | 24–30 | Assinatura junto ao lampião. Na entrada, 30–42. |
| `--opening` | 34–52 | Local da cena. O título extenso ganha mais entrelinha e corpo de 26–32. |
| `--heading` | 30–44 | Abertura de seção. Em telas compactas, o nome do capítulo cabe a partir de 26. |
| `--decision` | 26–34 | Pergunta a resolver, peso 590. Acima de 160 caracteres, usar a escala narrativa com esse peso. |
| `--chapter` e `--section` | 24–29 e 22–26 | Capítulos, títulos locais, capas e evidências. |
| `--narrative` | 20–22 | Situação, fatos, pistas e manual. Peso 430, entrelinha 1,53, medida de até 56ch na cena. |
| `--copy` e `--control` | 17 e 16 | Instruções e formulários. Ações com peso 700 ou 610, preenchimento ou contorno e foco visível. |
| `--metadata` e `--rubric` | 15 e 13 | Estado e procedência. Reservar as versais espaçadas para rótulos curtos. |

¹ Valores de projeto com raiz de 16 px. A fonte do navegador continua ajustável. As escalas usam rem e clamp. O cabeçalho e a grade da sala respondem à largura útil do contêiner, inclusive sob ampliação.

**Composição.** Em “Estação de Tingen · Às 00h13”, preserve o numeral proporcional e a composição equilibrada do título. Na fala “Ouvi o apito”, deixe a voz aparecer antes da explicação. `Prose` conserva quebras simples e cria parágrafos nas linhas em branco. Com `scene`, o itálico só alcança a citação inicial curta já delimitada por aspas curvas. Exiba o original sem interpretar HTML do grupo. A revisão do mestre e a situação publicada usam a mesma composição.

**Leitura rápida.** Deixe “PV 10/10”, atributos e sanidade na família de operação, com algarismos alinhados e tabulares. Uma legenda deve ficar próxima do que identifica. No dossiê, numere as provas e preserve a caixa original do nome da fonte. O livro de Fatos separa ordem, autoria e relato. No manual, a ênfase do autor destaca o nome dos controles. O texto copiável do prompt é integral.

**Assinatura.** Mantenha símbolo e nome separados. Em `Imprint`, o nome inteiro usa marfim. A palavra Mesa em itálico dá passagem às quatro capitais em romano. Os pares LO, OT e TM têm ajustes locais de avanço. O nome permanece selecionável. Títulos de campanha variam em extensão e usam o kerning da própria fonte, sem ajustes manuais por nome.

## Aplicação à Mesa LOTM

O tema está em `identity.css`. Newsreader dá voz às aberturas, passagens e documentos. Source Sans 3 conserva a leitura dos formulários. Ambas são locais. As cenas combinam carvão e papel com pequenos sinais de luz. A composição usa espaços e cortes de gravura inspirados na imprensa vitoriana. As referências de Morris e Beardsley motivam o uso de silhueta e negativo. O ritmo de leitura de Pentiment e Sunless Sea inspira o espaço dedicado à decisão. A arte é original. [Origem dos arquivos](docs/VISUAL.md).

### Lampião de Tingen

A estrela no vidro do lampião faz a ligação entre a rua da entrada e a mesa de investigação. O desenho em `Identity.tsx` usa uma única tinta. Conserve a distância entre a estrela e a armação, os arcos laterais e as duas aberturas horizontais. O relevo vem do recorte do fundo. Não use contorno, brilho ou sombra.

Na entrada, o símbolo ocupa 64 px ou 48 px no telefone. No cabeçalho, use 52 px ou 40 px. Quando faltar espaço, conserve a silhueta e o texto “Campanhas” no link de retorno. A assinatura por extenso permanece na entrada. Em Campanhas, a linha “Arquivo de Tingen” pode sair para acomodar o guia. No modo de cores forçadas, o lampião segue a tinta do sistema. Na aba do navegador, use `public/lampiao.svg`, com moldura alargada e sem arcos laterais. Confira a versão de 16 px em fundo claro e escuro.

### Tinta, papel e sinalização

| Papel | Token | Valor |
| --- | --- | --- |
| Carvão de fundo e painel | bg, panel | #151819, #202424 |
| Campos e superfície secundária | input, subtle | #101313, #2A2C2B |
| Leitura e apoio | text, muted | #F0E9DF, #C7BFB2 |
| Próxima ação e tinta no botão | accent, ink | #D5BD96, #181714 |
| Sinal do lampião e marfim claro | metal, ivory | #DFC291, #FFF5E5 |
| Aviso funcional e cera de ilustração | alert, wax | #E7A98D, #B8775D |
| Borda de controle e foco | edge, focus | #8E8A80, #FFDA97 |
| Foco sobre capa de papel | focus local | #563E2A |

- **Ficção.** Indique “Em risco” com triângulo e peso forte. O risco faz parte da decisão. Nos relatos e fichas, mostre autoria, presença e condição com posição, peso e rótulos. Use a cor do texto ou a de apoio. Reserve o latão para a marca, indicadores, navegação e ações.
- **Conexão.** “Ao vivo” vem com losango preenchido. A inicialização usa losango vazado. Reconexão, revogação e desconexão usam quadrado vazado e descrevem o estado por escrito.
- **Atenção.** Use o cobre em mensagens de erro, bordas de atenção e no ponteiro ou barra quando a pressão chegar ao máximo. Preserve o rótulo de pressão e a fração. A cor de cera fica restrita à ilustração. O foco muda para tinta escura em capas claras.
- **Revisão.** Verifique se a ação atual ainda aparece em escala de cinza. Confira o foco da capa, o estado de conexão, as fichas dos dois papéis, um fato assinado, a pressão no Dossiê e o Guia básico em 320 px.

| Área | Marca | Princípio de composição |
| --- | --- | --- |
| Entrada e campanhas | Porta e arquivo | Frontispício e capas com papel do participante |
| Cena | Relógio | Gravura, situação, escolha e alerta |
| Fichas | Perfil | Ofício, identidade, estado e depois progressão |
| Dossiê | Pasta | Evidências numeradas em papel, hipóteses ao lado |
| Fatos | Folha | Diário público com autor e ordem de leitura |
| Oficina | Pena | Índice privado e uma tarefa por vez |
| Facções | Brasão | Contatos públicos e consequências, bastidores separados |
| Acervo | Cofre | Aviso de spoilers seguido por filtros e registro |
| Guia | Livro | Passos ilustrados e retorno ao ponto de partida |

## Antes de aprovar outra tela

- Teste por teclado, nos dois papéis, a entrada, retorno e conexão com o servidor. Compare o foco e a seção ativa.
- Verifique 320, 390, 768 e 1440 px. Use cena vazia e cheia, textos no limite e imagens bloqueadas. Compare nome, atributos, decisão, risco e próximos passos com os dados de entrada. Revise erro, retomada e gravação pendente.
- Confira 4,5:1 para texto normal e 3:1 para controles e foco. Papel usa sua própria tinta escura. Não sobreponha texto essencial a hachura.
- Teste zoom de 200%, fontes lentas e bloqueadas. Aplique o [espaçamento da WCAG](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) com entrelinha 1,5, espaço após parágrafos de 2em, letras a 0,12em e palavras a 0,16em. Confirme a leitura da decisão e do risco completos.
- Rode `npm run check` e `npm run test:e2e`. Refaça a inspeção das imagens sintéticas de [VISUAL.md](docs/VISUAL.md) e atualize guia, manual e prompt quando mudar um caminho de uso.
