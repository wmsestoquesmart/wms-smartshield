---
title: "Criar endereços é uma permissão separada de excluir/etiquetas, e quem tinha a antiga não ganha a nova sozinho"
author: Wmsestoquesmart
date: 2026-11-28
branch: main
cost: { minutes: 30, tokens: 236582 }
id: l-9bd11efe
scope: repo
status: active
src: agent
touches:
  - CLAUDE.md
  - docs/manual/01-primeiros-passos.md
  - docs/manual/05-enderecos.md
  - docs/manual/08-administracao.md
  - index.html
  - supabase/functions/wms/core.js
  - supabase/functions/wms/index.ts
  - test/server.test.mjs
  - web/index.template.html
  - docs/manual/02-separacao-e-expedicao.md
---

## Decided
O Eduardo pediu (28/11/2026) uma opção separada para criar endereços. "Criar endereços" (criarEnd) é ligada por usuário; "Excluir endereços e imprimir etiquetas" (enderecos) continua com excluir, etiquetas e liberar sem estoque. Com qualquer uma das duas o operador abre Endereços › Ajustes vendo só a parte dele.
O PDF de etiqueta do Bling para Mercado Livre tem 3 páginas: etiqueta de envio, DANFE e declaração de conteúdo. O Rodrigo imprimiu as 3 em 27/11/2026 (pedido #10867). Para ML e Shopee, a Bancada lê o texto de cada página e pula as que têm DANFE, "Documento auxiliar" ou "Declaração de conteúdo". Se não sobrar nenhuma, imprime a página 1. As outras transportadoras continuam imprimindo o PDF inteiro.

## Tried and ruled out
Dar criarEnd automaticamente a quem já tinha enderecos: descartado, porque derrubaria a separação pedida. Na publicação, nenhum operador ativo tinha enderecos salvo, então ninguém perdeu acesso.

## Watch out
O CLI do Supabase (2.58) não roda SQL. Para consultar o banco de produção, use o SQL Editor do painel no Chrome do usuário (o texto entra pelo window.monaco) e só faça leitura sem pedido explícito.

In the code: core.js PERM_ACOES / PERM_DE_ACAO (gerarEnderecos: 'criarEnd'); index.template.html ajustesEnd(), guarda de rota em render(), aba 'ends' em telaAdmin; teste em server.test.mjs no bloco "permissões por usuário".
O link do PDF do Bling vence em 1 hora, então não dá para baixar uma etiqueta antiga depois para conferir. Página de PDF só com imagem não tem texto e é impressa. Ao concluir o pedido, o WMS põe uma impressão só na fila: páginas a mais vêm do arquivo do Bling, não de entradas duplicadas na fila.

In the code: core.js arquivoEtiqueta devolve soEtiqueta (semDanfe + transpMarket); index.template.html paginasDaEtiqueta/PAG_DANFE/PAG_DECL em etiquetaPdfImgs; vigiarVersaoTela agora recarrega também a Bancada parada (BANC_RODANDO).
