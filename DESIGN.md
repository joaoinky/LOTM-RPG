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

## Aplicação à Mesa LOTM

O tema está em `identity.css`. Fraunces dá contraste às aberturas. Source Sans 3 conserva a leitura dos formulários. Ambas são locais. As cenas combinam carvão e papel com pequenos sinais de luz. A composição usa espaços e cortes de gravura inspirados na imprensa vitoriana. As referências de Morris e Beardsley motivam o uso de silhueta e negativo. O ritmo de leitura de Pentiment e Sunless Sea inspira o espaço dedicado à decisão. A arte é original. [Origem dos arquivos](docs/VISUAL.md).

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
- Rode `npm run check` e `npm run test:e2e`. Refaça a inspeção das imagens sintéticas de [VISUAL.md](docs/VISUAL.md) e atualize guia, manual e prompt quando mudar um caminho de uso.
