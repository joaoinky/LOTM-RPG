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
| `--brand` | 24–30 | Assinatura junto ao selo. Na entrada, 30–42. |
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

**Assinatura.** Mantenha símbolo e nome separados. Em `Imprint`, a palavra Mesa em itálico de latão abre um bloco de quatro capitais em marfim. Os pares LO, OT e TM têm ajustes locais de avanço. O nome permanece selecionável. Títulos de campanha variam em extensão e usam o kerning da própria fonte, sem ajustes manuais por nome.

## Aplicação à Mesa LOTM

O tema está em `identity.css`. Newsreader dá voz às aberturas, passagens e documentos. Source Sans 3 conserva a leitura dos formulários. Ambas são locais. As cenas combinam carvão e papel com pequenos sinais de luz. A composição usa espaços e cortes de gravura inspirados na imprensa vitoriana. As referências de Morris e Beardsley motivam o uso de silhueta e negativo. O ritmo de leitura de Pentiment e Sunless Sea inspira o espaço dedicado à decisão. A arte é original. [Origem dos arquivos](docs/VISUAL.md).

| Papel | Token | Valor |
| --- | --- | --- |
| Fundo e superfície | bg, panel | #11171C, #1C252B |
| Leitura e apoio | text, muted | #F0E9DF, #BAC0BD |
| Próxima ação e tinta no botão | accent, ink | #DBB682, #181714 |
| Conectado e risco | ok, danger | #97C0B5, #E38177 |
| Borda do controle e foco | edge, focus | #858884, #FFCB7F |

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
