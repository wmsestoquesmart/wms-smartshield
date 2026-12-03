# WMS Smart Shield

WMS interno da Smart Shield. O estoque oficial continua no Bling; o WMS cuida do que acontece dentro do estoque:

- Separação e expedição: os pedidos do Bling chegam sozinhos, a separação é feita pela etiqueta do endereço (um pedido ou vários numa viagem), a conferência é pelo celular e a etiqueta de envio e a DANFE saem impressas na bancada.
- Endereços: onde cada produto fica, mapa e etiquetas.
- Contagem cíclica cega, em que toda diferença vai para a aprovação do admin.
- Saída e entrada rápida, recebimento pela NF-e do fornecedor, Produtos, Comprar e Indicadores.
- Brinde automático na conferência do pedido pelo celular (a extensão do Checkout do Bling foi aposentada em 03/12/2026).

- Tela: https://wms-smartshield.vercel.app (Vercel, publica sozinha a cada push na `main`)
- App Android: https://wms-smartshield.vercel.app/WMS-Smart-Shield.apk
- Servidor e banco: Supabase (Edge Function `wms` + Postgres)

## Documentação

[Manual da equipe, documentação técnica e decisões](docs/README.md). As regras de negócio e a infraestrutura estão nesses documentos.

```bash
scripts/build.sh                      # gera index.html e supabase/functions/wms/index.ts
cd test && npm i && node server.test.mjs
```
