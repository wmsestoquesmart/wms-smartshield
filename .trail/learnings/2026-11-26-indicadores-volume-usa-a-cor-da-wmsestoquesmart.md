---
title: "Indicadores: volume usa a cor da marca; verde/amarelo/vermelho só para bom/ruim; itens 3+4 e Checkout/planilha do relatório ficaram de fora"
author: Wmsestoquesmart
date: 2026-11-26
branch: main
cost: { minutes: 1579, tokens: 15596701 }
id: l-e0475b1a
scope: repo
status: active
src: agent
touches:
  - index.html
  - web/index.template.html
  - docs/manual/07-comprar-e-indicadores.md
  - supabase/functions/wms/core.js
  - supabase/functions/wms/index.ts
  - test/server.test.mjs
  - CLAUDE.md
  - docs/manual/02-separacao-e-expedicao.md
  - docs/manual/04-contagem-e-aprovacoes.md
  - test/fakebling.mjs
---

## Decided
- Gráficos de volume dos Indicadores (pedidos por dia, separação por pessoa, curva ABC) usam a cor da marca (var(--acc)); verde/amarelo/vermelho só onde indicam bom/ruim (limites 90/70).
- Do relatório de revisão de 25/11/2026, o Eduardo escolheu implementar: uso do WMS, endereço e saída rápida, pendências do Concluir.

## Tried and ruled out
- Deixar tudo que é neutro em cinza (revisão automática de 26/11): o Eduardo achou a tela "preto e branco" e pediu a cor de volta.
- Itens 3+4 do relatório (contagem do dia, aprovação com mais informação) e os do Checkout/planilha (trava do Checkout para admin, brindes): não escolhidos por ele naquele momento.

## Watch out
- Não reaplicar o cinza nos gráficos de volume ao "padronizar cores".

In the code: CSS .ix-b i, .ix-b.hoje i, .ix-neu, .c-a/.c-b, .ix-card .cls.A em web/index.template.html (commit e498529).
