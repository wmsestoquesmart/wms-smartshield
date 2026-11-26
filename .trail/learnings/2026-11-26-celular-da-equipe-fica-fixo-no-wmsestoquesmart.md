---
title: "Celular da equipe fica fixo no WMS com o app como dono do aparelho (quiosque), não com fixar tela"
author: Wmsestoquesmart
date: 2026-11-26
branch: main
cost: { minutes: 63, tokens: 476725 }
id: l-057801d8
scope: repo
status: active
src: agent
touches:
  - app/quiosque.mjs
  - ".github/workflows/apk.yml"
  - web/index.template.html
  - docs/decisoes/0016-celular-fixo-no-wms.md
  - index.html
  - WMS-Smart-Shield.apk
  - versao-app.json
  - CLAUDE.md
  - docs/manual/02-separacao-e-expedicao.md
  - docs/manual/08-administracao.md
---

## Decided
O Eduardo escolheu o quiosque de verdade para os celulares Xiaomi/Redmi/Poco da equipe, because precisa impedir de fato o uso de outros apps: o app WMS vira dono do aparelho e trava o celular nele. O admin libera por minutos ou desativa em Configurações.
No app Android, a tela zera os espaços de segurança (--sa-top/--sa-bottom), because o próprio app já fica abaixo da barra do Android e o WebView novo ainda informa a altura da barra, o que deixava o topo com espaço em dobro. O app é reconhecido pelo "; wv)" do navegador, because o aviso do Capacitor chega tarde demais.
O filtro de transportadora de cada usuário fica no servidor, because a tela sozinha não cobre a notificação de pedido novo nem o Início. A família da transportadora usa a mesma regra da tela, por isso a função que encurta a transportadora no servidor passou a ser igual à da tela.
O espaço da barra do Android no topo da tela é zerado só até o Android 14, because ali o app fica abaixo da barra e o WebView novo informa a altura dela mesmo assim (espaço em dobro). Do Android 15 em diante o app é desenhado por baixo da barra e o espaço é necessário. O app também esconde a barra de cima ao abrir (puxar mostra por uns segundos), a pedido do Eduardo.

## Tried and ruled out
- Fixar tela do Android: descartado because qualquer pessoa com o PIN do aparelho sai da trava.
- Só reduzir distração (perfil de trabalho, bloqueio de apps): descartado because dá para burlar.
- MDM de terceiros: descartado because traz custo e mais uma conta para cuidar.
- Reconhecer o app só pelo Capacitor.getPlatform(): ruled out because no app com server.url remoto ele chega depois do primeiro desenho.
- Script de medição colado com replace no primeiro </body>: ruled out because o modelo tem </body> dentro de strings de JS (impressão da DANFE). O script caiu ali, quebrou a página para todo mundo por cerca de 3 minutos e foi revertido.
- Ligar celular e usuário pelo nome guardado no celular: ruled out because nome pode repetir e mudar; o celular recebia as transportadoras de outra pessoa (achado da revisão).
- Filtrar os atrasados depois do corte de 50: ruled out because, com muitos atrasados de outra transportadora, os da pessoa sumiam.
- Zerar o espaço em todo Android: ruled out because no celular Android 15+ a hora e a bateria ficaram por cima do cabeçalho.

## Watch out
- Não foi testado em aparelho real. Xiaomi pode atrapalhar ao tirar as contas e na depuração USB de segurança; otherwise o comando do adb fails with "already some accounts".
- O projeto Android é recriado a cada build, por isso o código nativo tem de continuar vindo do script, otherwise some no próximo build.
- A atualização do app pelo instalador do Android só funciona com a pausa da trava (5 min, feita pela tela), because com a trava o instalador não abre.

In the code: app/quiosque.mjs (rodado pelo .github/workflows/apk.yml), cardQuiosque e baixarAtualizacao em web/index.template.html, docs/decisoes/0016-celular-fixo-no-wms.md. Ligar: adb shell dpm set-device-owner br.com.smartshield.wms/.AdminReceiver
- O app dono do aparelho não fecha com "am force-stop" nem "am crash". Com a trava ligada também não dá para mandar o app para segundo plano. Para recarregar a página: "adb reboot", because o app abre sozinho como tela inicial. Prints feitos antes disso mostram a página antiga.
- O WebView de fábrica do Xiaomi (87) não entende color-mix: barras transparentes e cores erradas. Precisa atualizar o Android System WebView pela Play Store.

In the code: web/index.template.html, a classe app-android no script do início e as variáveis --sa-top/--sa-bottom no :root.
- Lista nova de pedidos por transportadora precisa passar pelo filtro do usuário, otherwise a pessoa vê pedido que não devia (as pendências do Concluir já tinham escapado uma vez).
- O botão de salvar as transportadoras só libera depois de a lista carregar, because salvar sem os botões apagava a escolha.
- Abrir pedido pelo número ou pela etiqueta não é filtrado, de propósito (conferência).

In the code: supabase/functions/wms/core.js (grupoTransp, veTransp, soDoUsuario, gruposTransp, avisarNovos, notificarTodos aceita função; ações separacao/separados/atrasados/refazerPendencia/resolverPendencia), usuarios.transportadoras e dispositivos.usuario_id em sql/schema.sql, bloco "Transportadoras na separação" em web/index.template.html.
- O Xiaomi recusa "adb install" (INSTALL_FAILED_USER_RESTRICTED), mesmo com o app dono do aparelho, so o app novo entra pela atualização dentro do próprio app.

In the code: script do início em web/index.template.html (versão do Android pelo navegador, classe app-android, --sa-top/--sa-bottom); esconderBarra no MainActivity gerado por app/quiosque.mjs.
