# 0016: Celular fixo no WMS (modo quiosque pelo próprio app)

## Situação
Aceita (26/11/2026). Ainda não testada em aparelho real.

## Contexto
A equipe usa celulares Android (Xiaomi/Redmi/Poco) só para o WMS, e era preciso impedir o uso de outros apps.

## Decisão
O app Android vira dono do aparelho (device owner) e liga o *lock task* do Android: sem barra, sem outros apps, e o WMS volta sozinho depois de reiniciar. O código nativo é gerado pelo workflow (`app/quiosque.mjs`), porque o projeto Android é recriado a cada build. Em celular que não foi ligado ao PC (`dpm set-device-owner`), nada muda. O admin libera por alguns minutos (para atualizar) ou desativa em Configurações.

## Alternativas
- Fixar tela do Android: não precisa de código, mas qualquer um com o PIN do aparelho sai.
- MDM de terceiros: custo e mais uma conta para cuidar.

## Consequências
- Para ligar, é preciso tirar todas as contas do celular e usar o `adb` uma vez.
- A atualização do app pelo instalador do Android precisa da pausa (a tela faz sozinha, 5 min).
- A mudança fica só em `app/` e no workflow, então exige APK novo.
