---
title: Botão que precisa ficar à vista no celular vai num painel fixo acima da barra de menu de baixo
author: Wmsestoquesmart
date: 2026-11-27
branch: main
cost: { minutes: 8, tokens: 98802 }
id: l-4a7a824f
scope: repo
status: active
src: agent
touches:
  - docs/manual/02-separacao-e-expedicao.md
  - index.html
  - web/index.template.html
  - test/ui.py
---

## Decided
Ações que a pessoa precisa ter sempre à mão (ex.: "Separar juntos" no lote) ficam num painel fixo (position: fixed) logo acima da barra de menu de baixo do celular, com padding no fim da lista para o último item não ficar escondido. No PC (menu lateral, Separação em duas colunas) o mesmo painel vira sticky no pé da coluna que rola.

## Tried and ruled out
Botão sticky no fim da lista (bottom ~10px): no celular a barra de menu de baixo (fixa, z-index 6) ficava por cima dele, e quem estava no meio da lista não via o botão.

## Watch out
A barra de baixo ocupa uns 78 px + safe-area. Qualquer coisa fixa embaixo no celular precisa subir ~90 px quando a barra está visível (body:has(#barra:not([hidden]))).
O teste da tela (test/ui.py) precisa de um devserver novo (banco zerado). Com o devserver já usado, ele falha logo no começo procurando #go.

In the code:
web/index.template.html: .lote-flut (CSS perto de "lote: painel flutuante") e o painel em telaSeparar (ids lfaz, lsair2).
