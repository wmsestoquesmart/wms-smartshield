---
title: Botão que precisa ficar à vista no celular vai num painel fixo acima da barra de menu de baixo
author: Wmsestoquesmart
date: 2026-11-27
branch: main
cost: { minutes: 27, tokens: 288772 }
id: l-4a7a824f
scope: repo
status: active
src: agent
touches:
  - docs/manual/02-separacao-e-expedicao.md
  - index.html
  - web/index.template.html
  - test/ui.py
  - ".github/workflows/backup.yml"
---

## Decided
Ações que a pessoa precisa ter sempre à mão (ex.: "Separar juntos" no lote) ficam num painel fixo (position: fixed) logo acima da barra de menu de baixo do celular, com padding no fim da lista para o último item não ficar escondido. No PC (menu lateral, Separação em duas colunas) o mesmo painel vira sticky no pé da coluna que rola.
O backup semanal confere o endereço do banco sem mostrar a senha (usuário, servidor, tamanho da senha, colchetes, aspas, espaço, @ na senha) antes do pg_dump, e diz o que corrigir.

## Tried and ruled out
Botão sticky no fim da lista (bottom ~10px): no celular a barra de menu de baixo (fixa, z-index 6) ficava por cima dele, e quem estava no meio da lista não via o botão.
Achar que "password authentication failed" logo depois de trocar a senha era a senha errada: a mesma senha passou a funcionar sozinha uma hora depois. O pooler do Supabase (Supavisor) demora a aceitar a senha nova.

## Watch out
A barra de baixo ocupa uns 78 px + safe-area. Qualquer coisa fixa embaixo no celular precisa subir ~90 px quando a barra está visível (body:has(#barra:not([hidden]))).
O teste da tela (test/ui.py) precisa de um devserver novo (banco zerado). Com o devserver já usado, ele falha logo no começo procurando #go.

In the code:
web/index.template.html: .lote-flut (CSS perto de "lote: painel flutuante") e o painel em telaSeparar (ids lfaz, lsair2).
Com `set -o pipefail`, `zcat arquivo | grep -q ...` dá erro falso: o grep -q para no primeiro achado, o zcat leva SIGPIPE ("gzip: stdout: Broken pipe") e o pipeline falha mesmo com a tabela no backup. Usar grep sem -q (> /dev/null).
Depois de trocar a senha do banco, esperar antes de rodar o backup; se o formato estiver certo e o erro for de senha, rodar de novo mais tarde antes de trocar outra vez.

.github/workflows/backup.yml: passo "Conferir o segredo" e a linha zcat | grep 'CREATE TABLE "public"."produtos"'.
