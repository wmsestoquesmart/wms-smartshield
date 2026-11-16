# WMS Smart Shield

WMS interno da Smart Shield. O Bling continua sendo o estoque oficial; o WMS cuida do que ele não cobre:

- **Saída rápida:** uso interno, perda, demonstração e brinde avulso, com baixa direto no Bling.
- **Brinde automático:** baixa do brinde quando a extensão do Checkout confirma "Brinde colocado".
- **Contagem cíclica:** contagem cega, com ajuste automático para diferenças pequenas e aprovação do administrador para as grandes.
- **Relatório de perdas** em R$.

- **Tela:** https://wms-smartshield.vercel.app (Vercel, publica sozinha a cada push na `main`)
- **Servidor e banco:** Supabase (Edge Function `wms` + Postgres)
- **Contexto completo, regras e pendências:** [CLAUDE.md](CLAUDE.md)

```bash
scripts/build.sh                      # gera index.html e supabase/functions/wms/index.ts
cd test && npm i && node server.test.mjs
```
