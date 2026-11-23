# WMS Smart Shield

WMS interno da Smart Shield. O Bling continua sendo o estoque oficial; o WMS cuida do que acontece dentro do estoque:

- **Separação e expedição:** pedidos do Bling chegam sozinhos, separação pela etiqueta do endereço (um pedido ou vários numa viagem), conferência pelo celular, etiqueta de envio e DANFE impressas na bancada.
- **Endereços:** onde cada produto fica, mapa, etiquetas.
- **Contagem cíclica cega:** toda diferença vai para a aprovação do admin.
- **Saída e entrada rápida, recebimento pela NF-e do fornecedor, Produtos, Comprar e Indicadores.**
- **Brinde automático** pela extensão do Checkout do Bling.

- **Tela:** https://wms-smartshield.vercel.app (Vercel, publica sozinha a cada push na `main`)
- **App Android:** https://wms-smartshield.vercel.app/WMS-Smart-Shield.apk
- **Servidor e banco:** Supabase (Edge Function `wms` + Postgres)

## Documentação

- [Manual da equipe, documentação técnica e decisões](docs/README.md)
- [CLAUDE.md](CLAUDE.md): regras de negócio, infraestrutura e pendências (contexto do Claude Code)

```bash
scripts/build.sh                      # gera index.html e supabase/functions/wms/index.ts
cd test && npm i && node server.test.mjs
```
