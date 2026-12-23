# Selos da mesa

A Cena apresenta o que mudou e o próximo passo. Cada área tem endereço próprio. Use `#/c/{id}/dossie` ou acrescente `/guia`. Os controles de uma área permanecem montados enquanto a pessoa lê a ajuda. A troca de campanha, saída da conta ou recarga não preserva rascunhos de formulários.

## Traço e origem

A leitura visual das oito imagens privadas fornecidas para direção de arte identificou cinco composições distintas. A grade de emblemas sugere silhuetas reconhecíveis, o metal entrelaçado sugere pontas afiladas, o medalhão claro destaca o negativo, a gravura do livro reúne elementos orgânicos e o mostrador concentra a luz. As referências privadas não são distribuídas.

Os dez WebP originais de 512 px em `src/web/public/selos` foram produzidos com ImageGen para este projeto, usando a descrição dos motivos. Não reproduzem insígnias oficiais. O portão indica a entrada, o mapa identifica campanhas, o relógio marca a cena, a lupa reúne pistas, o frasco e a escada representam avanço, os tubos indicam o registro compartilhado, os anéis representam vínculos, a chave indica preparação, o relicário indica custódia e a lamparina identifica ajuda. O dado no motivo de Fatos é ornamental. Não existe rolagem automática nessa tela. Os SVG de instrução são desenhos próprios em `Etching.tsx`. O navegador busca o WebP da página visitada, sem fonte ou CDN externa. A antiga paisagem de Tingen fica como arte histórica do primeiro desenho.

Inspirações de leitura, sem reprodução de imagens ou texto:

- [Livro 1, cap. 1](https://www.webnovel.com/book/11022733006234505/31208015751346911) e [cap. 17](https://www.webnovel.com/book/11022733006234505/31208764703047427) para luz carmesim, fachada e acesso reservado. [Cap. 54](https://www.webnovel.com/book/11022733006234505/31623450237921123) para a conversa de consulta.
- The Metropolitan Museum of Art, [estudo heráldico britânico do século XIX](https://www.metmuseum.org/art/collection/search/387632), ornamentos vegetais ao redor de uma figura central, e [ex-líbris de M. Ogle](https://www.metmuseum.org/art/collection/search/821782), gravura britânica.

## Conferência

Rode `mkdir -p /tmp/lotm-capitulos` e `LOTM_PREVIEW=1 npm run test:e2e` no Linux para capturar a campanha fictícia. As capturas são opcionais e ficam fora do Git. Não use dados reais. Para testar, entre por teclado, navegue, preencha uma pista privada e volte da ajuda sem perder o texto. Verifique a separação entre papéis antes de projetar qualquer tela.

As seis vinhetas de ScenePrint.tsx são desenhos originais em SVG feitos para a Oficina. Usam linha de latão sobre tinta escura e uma lua carmesim. Os textos e figuras representam cenas modulares de mesa, sem material gráfico oficial.
