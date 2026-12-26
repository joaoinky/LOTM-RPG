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

As famílias variáveis Fraunces e Source Sans 3 vêm das distribuições Fontsource, subconjunto latino, com os termos SIL Open Font License por família em `src/web/public/tipos`. Os arquivos são servidos localmente.

## Referências de leitura

- [Livro 1, cap. 1](https://www.webnovel.com/book/11022733006234505/31208015751346911) e [cap. 17](https://www.webnovel.com/book/11022733006234505/31208764703047427) para luz carmesim, fachada e acesso reservado. [Cap. 54](https://www.webnovel.com/book/11022733006234505/31623450237921123) para a conversa de consulta.
- The Metropolitan Museum of Art, [estudo heráldico britânico do século XIX](https://www.metmuseum.org/art/collection/search/387632), ornamentos vegetais ao redor de uma figura central, e [ex-líbris de M. Ogle](https://www.metmuseum.org/art/collection/search/821782), gravura britânica.

## Conferência

Rode `LOTM_PREVIEW=1 LOTM_PREVIEW_DIR="$(mktemp -d)" npm run test:e2e` no Linux para capturar a campanha fictícia. As capturas são opcionais e ficam fora do Git. Não use dados reais. Para testar, entre por teclado, navegue, preencha uma pista privada e volte da ajuda sem perder o texto. Verifique a separação entre papéis antes de projetar qualquer tela.

As seis vinhetas de ScenePrint.tsx são desenhos originais em SVG feitos para a Oficina. Usam linha de latão sobre tinta escura e uma lua carmesim. Os textos e figuras representam cenas modulares de mesa, sem material gráfico oficial.
