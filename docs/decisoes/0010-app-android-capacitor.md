# 0010: App Android como casca (Capacitor) que abre a tela da Vercel

## Situação
Aceita

## Data
2026-11-18

## Contexto
No navegador do celular, a câmera precisava ser liberada a cada vez, o botão voltar saía do WMS e não havia notificação com o app fechado.

## Decisão
- App Android com **Capacitor 7** (`app/`) que abre https://wms-smartshield.vercel.app. A tela continua uma só para computador e celular.
- O GitHub Actions monta, assina e publica o APK a cada push em `app/`, também na raiz do site (o Releases do repositório privado exige login).
- Notificações por **Firebase Cloud Messaging**.
- Atualização dentro do app: compara o `versionCode` com `versao-app.json` do site e oferece baixar e instalar.

## Alternativas
- **App nativo separado:** descartada; duplicaria toda a tela.
- **Só o site (PWA):** era o que existia; não resolvia notificação com o app em segundo plano nem a câmera.

## Consequências
- Mudanças de tela chegam ao app sem APK novo; só mudanças em `app/` exigem nova versão.
- Na primeira instalação o Android pede para permitir "instalar apps desconhecidos".
