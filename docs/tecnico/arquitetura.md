# Arquitetura

```
 celulares (app Android)        PC da bancada (Chrome, #bancada)      PC da expedição (Chrome + extensão)
        │                                │                                      │
        └──────────── tela (index.html, Vercel) ────────────┘          GET ?action=brinde|separacao
                              │ POST {acao, dados, sessao}                        │
                              ▼                                                   ▼
              Supabase Edge Function "wms" (us-east-1) ◄──── pg_cron a cada 2 min (GET ?action=cron)
                 │                │                 │                 │
          Postgres (Supabase)   Bling API v3   Melhor Envio    Firebase (FCM)   Planilha PEDIDOS (Apps Script)
```

## Peças

| Peça | Fonte | Publicado como | Onde roda |
|---|---|---|---|
| Tela | `web/index.template.html` | `index.html` (gerado) | Vercel, projeto `wms-smartshield`; publica a cada push na `main` |
| Servidor | `supabase/functions/wms/core.js` + `wrapper.ts` | `supabase/functions/wms/index.ts` (gerado) | Supabase Edge Function `wms`, Verify JWT desligado |
| Banco | `sql/schema.sql` | colado no SQL Editor | Supabase Postgres, projeto `xxfingldqplbralrrvtt` |
| App Android | `app/` (Capacitor 7) | APK montado pelo GitHub Actions (`.github/workflows/apk.yml`) | celulares; abre a tela da Vercel |
| Extensão | `extensao/src/` | `extensao/dist/` (esbuild) | Chrome do PC da expedição |
| WMS antigo | `legado/apps-script-fase1/` | — | substituído, só referência |
| Script da planilha | `legado/planilha-pedidos/` | Apps Script da planilha PEDIDOS | Google |

## Como o servidor é montado

- `core.js` tem **toda** a lógica e não depende de Deno nem de Node. Ele recebe de fora o banco (`q` e `tx`) e o `fetch`. Isso permite testar o mesmo código em Node com um Postgres local e um Bling simulado ([decisão 0003](../decisoes/0003-core-sem-dependencia-de-plataforma.md)).
- `wrapper.ts` liga o core ao Postgres (`npm:postgres`, variável `SUPABASE_DB_URL`, conexão direta) e ao `Deno.serve`.
- `scripts/build.sh` concatena os dois em `index.ts` e gera `index.html` trocando `__API_URL__` e colando o cálculo de caixa (`extensao/src/packer.js`) e o cadastro de medidas (`extensao/src/catalog.json`) via `scripts/colar.mjs`.

## Fluxo de uma chamada da tela

1. A tela faz `POST` para `.../functions/v1/wms?forceFunctionRegion=us-east-1` com `{acao, dados, sessao}`. O parâmetro de região faz a função rodar ao lado do banco (cerca de 0,5 s por chamada em vez de 3 s).
2. `tratar()` encaminha para `api()`. Ações públicas: `estado`, `primeiroAdmin`, `login`. As outras exigem sessão; as de admin, `usuarios.admin`.
3. A resposta é sempre `{ok: true, r}` ou `{ok: false, erro}`. `erro: 'SESSAO'` faz a tela voltar ao login.

## Segurança

- Todas as tabelas têm **RLS ligado e nenhuma política**: a API pública do Supabase não lê nada; só a função, com conexão direta, lê e grava.
- Login por PIN com SHA-256 + salt (`config.SALT`), 5 erros bloqueiam 5 min, sessão de 6 h renovada a cada chamada.
- Segredos (Client Secret do Bling, tokens do Melhor Envio, conta de serviço do Firebase, token da planilha) ficam **só** na tabela `config`, colados pelo admin na tela. Nunca no repositório.
- Chamadas externas (`GET ?action=`) exigem token: `CRON_TOKEN` para o cron, o token da extensão para o resto.

## Limites que moldam o código

- **Plano Free do Supabase:** a função tem pouco tempo de CPU (cerca de 2 s) e tempo de parede limitado. Por isso a sincronização de produtos é em lotes (`inicio` → `lote` → `fim`, cerca de 25 s cada) e o cálculo de Comprar anda em rodadas pequenas (`ritmoPasso`). O projeto **pausa depois de 7 dias sem uso**.
- **Bling:** 3 requisições por segundo (pausa de 340 ms entre chamadas; 429 tenta de novo). O refresh token muda a cada uso, então a renovação é feita com trava (`pg_advisory_xact_lock`) para duas chamadas ao mesmo tempo não invalidarem uma à outra.
- **Retorno do OAuth** não pode servir HTML (o Supabase entrega como texto puro): responde com 302 de volta para a tela, com `?bling=ok|erro&msg=` (ou `?me=`).
