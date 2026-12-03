# Testar e publicar

## Gerar os arquivos

Depois de mudar `core.js`, `wrapper.ts`, `web/index.template.html`, `extensao/src/packer.js` ou `extensao/src/catalog.json`:

```bash
scripts/build.sh
```

Gera `supabase/functions/wms/index.ts` e `index.html`. Nunca edite esses dois à mão.

## Testar (sempre antes de publicar)

Precisa de um Postgres local na porta 5433 (usuário `postgres`, sem senha).

```bash
cd test && npm i
node server.test.mjs            # servidor + banco de verdade + Bling simulado (fakebling.mjs)
node devserver.mjs &            # tela + API local em http://localhost:8787
python3 ui.py                   # fluxo da tela no Chrome (Playwright); capturas em test/shots/
```

## Publicar

1. **Banco:** cole o SQL novo no SQL Editor do Supabase (só `add column if not exists` / `create table if not exists`; nunca apague dados sem perguntar).
2. **Servidor:** `supabase functions deploy wms --no-verify-jwt` (com o CLI logado) ou cole `index.ts` no editor do painel e clique em "Deploy updates". Confira com `POST {"acao":"estado"}`.
3. **Tela:** commit do `index.html` na `main`. A Vercel publica sozinha (o `.vercelignore` publica só a tela).
4. **App Android:** push em `app/` dispara o GitHub Actions, que monta, assina (chave nos segredos `ANDROID_KEYSTORE`/`ANDROID_KEYSTORE_PASSWORD` ou, sem eles, no cache do Actions; **nunca cria chave nova sozinho**: sem chave o build para com erro. A rotina `chave-app.yml` renova o cache toda segunda e guarda a chave criptografada com a `BACKUP_SENHA` como artifact de 90 dias; cópia local em `Documentoswms-chave-do-app`) e publica o APK em Releases e na raiz do site, com `versao-app.json`. O app compara o `versionCode` (número da execução do workflow) e oferece a atualização. Mudança só na tela não precisa de APK novo, porque o app abre a tela da Vercel.
5. **Extensão:** aposentada ([decisão 0019](../decisoes/0019-extensao-do-checkout-aposentada.md)); não se publica mais. Só o build da tela usa `extensao/src/` (`packer.js`, `catalog.json`, `config.js`).

## Ordem quando a mudança mexe em tudo

Banco, depois servidor, depois tela. Assim a tela nova nunca chama uma ação que o servidor ainda não tem, e o servidor novo nunca usa uma coluna que o banco ainda não tem.
