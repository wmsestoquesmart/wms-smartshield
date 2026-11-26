---
title: "Celular da equipe fica fixo no WMS com o app como dono do aparelho (quiosque), não com fixar tela"
author: Wmsestoquesmart
date: 2026-11-26
branch: main
cost: { minutes: 1, tokens: 1506 }
id: l-057801d8
scope: repo
status: active
src: agent
touches:
  - app/quiosque.mjs
  - ".github/workflows/apk.yml"
  - web/index.template.html
  - docs/decisoes/0016-celular-fixo-no-wms.md
---

## Decided
O Eduardo escolheu o quiosque de verdade para os celulares Xiaomi/Redmi/Poco da equipe, because precisa impedir de fato o uso de outros apps: o app WMS vira dono do aparelho e trava o celular nele. O admin libera por minutos ou desativa em Configurações.

## Tried and ruled out
- Fixar tela do Android: descartado because qualquer pessoa com o PIN do aparelho sai da trava.
- Só reduzir distração (perfil de trabalho, bloqueio de apps): descartado because dá para burlar.
- MDM de terceiros: descartado because traz custo e mais uma conta para cuidar.

## Watch out
- Não foi testado em aparelho real. Xiaomi pode atrapalhar ao tirar as contas e na depuração USB de segurança; otherwise o comando do adb fails with "already some accounts".
- O projeto Android é recriado a cada build, por isso o código nativo tem de continuar vindo do script, otherwise some no próximo build.
- A atualização do app pelo instalador do Android só funciona com a pausa da trava (5 min, feita pela tela), because com a trava o instalador não abre.

In the code: app/quiosque.mjs (rodado pelo .github/workflows/apk.yml), cardQuiosque e baixarAtualizacao em web/index.template.html, docs/decisoes/0016-celular-fixo-no-wms.md. Ligar: adb shell dpm set-device-owner br.com.smartshield.wms/.AdminReceiver
