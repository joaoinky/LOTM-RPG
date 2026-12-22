# Arquivo de Tingen

O projeto visual imagina uma repartição depois do expediente. A luz carmesim do [capítulo 1](https://www.webnovel.com/book/11022733006234505/31208015751346911) e a repartição sob fachada do [capítulo 17](https://www.webnovel.com/book/11022733006234505/31208764703047427) inspiram a atmosfera. O relógio às 00h13 remete ao piloto da Mesa. A silhueta urbana não representa um mapa canônico.

A pena dentro de uma rosa dos ventos em `src/web/Identity.tsx` e a gravura vetorial `src/web/tingen.svg` foram desenhadas para o projeto, sem logotipo, imagens oficiais, fontes externas ou fan art. Reutilize Imprint nas entradas, mantenha a gravura decorativa e conserve os rótulos textuais de privacidade e pressão. A base de componentes fica em `styles.css` e a composição em `identity.css`.

Rode `mkdir -p /tmp/lotm-visual-preview` e `LOTM_PREVIEW=1 npm run test:e2e` para registrar telas com usuários fictícios no Linux. Os PNGs ficam fora do repositório. Sem a variável o teste não grava imagens. Confira os atalhos com teclado e o painel em 320, 390, 768, 1024 e 1360 px. Não use campanhas reais para produzir material de demonstração.
