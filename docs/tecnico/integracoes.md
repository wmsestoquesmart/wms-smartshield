# Integrações

## Bling (API v3)

App privado "WMS Smart Shield" na Área do Integrador. Link de redirecionamento: `https://xxfingldqplbralrrvtt.supabase.co/functions/v1/wms`. Client ID e Secret ficam em `config`. Escopos: veja [Administração](../manual/08-administracao.md#integrações).

| Uso | Chamada |
|---|---|
| Produtos (sincronizar) | lista de produtos + detalhe de cada um (em lotes) |
| Saldo | saldo físico total (todos os depósitos) |
| Lançar entrada/saída | `POST /estoques` (operação `E` ou `S`, `preco` e `custo` = 0, observação com quem e por quê) |
| Pedidos para separar | `GET /pedidos/vendas?idsSituacoes[]=...&dataInicial=...` + detalhe |
| Situações | `GET /situacoes/modulos` e `/situacoes/modulos/{id}` |
| Mudar situação ao concluir | `PATCH /pedidos/vendas/{id}/situacoes/{situacao}` |
| Etiqueta de envio | `GET /logisticas/etiquetas?formato=PDF&idsVendas[]=` |
| DANFE simplificada | `GET /pedidos/vendas/{id}` › `notaFiscal.id`, `GET /nfe/{id}`, `GET /nfe/documento/{chave}?formato=xml` (gzip + base64). A etiqueta 10 × 15 é montada pelo WMS: o Bling não gera esse formato pela API |
| A caminho (Comprar) | `GET /pedidos/compras` (situações 0 e 3) + detalhe |

Regras de uso: 3 requisições/s (340 ms entre chamadas), 429 tenta de novo, refresh token renovado com trava.

Kit virtual (`formato='E'`, `tipo_estoque='V'`): todo lançamento vai para os componentes × quantidade. Caixa de película é um kit virtual de um filme só.

## Melhor Envio

Usado nos pedidos cujo frete foi comprado no Melhor Envio.

- Token pessoal (o recomendado): `ME_REFRESH=PESSOAL`, não renova. O assistente de app do Melhor Envio exige unidade de postagem perto do endereço, e Cianorte não tem.
- Aplicativo (alternativa): app próprio no ME, permissões `orders-read shipping-generate shipping-print`; `ME_*` em `config`; callback = URL da função, `state` começa com `me`; token de 30 dias renovado sozinho.
- Ao concluir um pedido: `GET /api/v2/me/orders/search?q=<CPF/CNPJ do destinatário da nota>` e pega o envio com `invoice.key` = chave da NF-e (status released/posted). Comprado e não gerado: `POST /shipment/generate`. Na fila fica `link='melhorenvio:<id>'`; a bancada pede o PDF em `GET /api/v2/me/imprimir/pdf/<id>`. Achou no ME, não pede etiqueta ao Bling.

## Firebase Cloud Messaging

- Projeto `wms-smart-shield`. A conta de serviço fica só em `config.FCM_CONTA` (colada em Administração › Separação).
- Cada celular com o app se registra em `dispositivos` ao entrar.
- O cron manda notificação para pedidos com `separacoes.avisado=false`.
- `app/google-services.json` é configuração pública e pode ficar no repositório. A chave `*firebase-adminsdk*.json`, **nunca**.

## Planilha PEDIDOS (Google)

- Script em `legado/planilha-pedidos/`. URL e token em `config` (`PLANILHA_URL`, `PLANILHA_TOKEN`), os mesmos da extensão.
- O WMS usa: `BRINDES` (brinde a confirmar na conferência), `FORMA DE ENVIO` (transportadora quando o Bling não informa) e muda `FASE` de `EXPEDIÇÃO` para `PEDIDO PRONTO` ao concluir.

## Agendamento (Supabase pg_cron + pg_net)

Job `wms-pedidos`, a cada 2 minutos, chama `GET ?action=cron&token=<CRON_TOKEN>`. Ele mantém a separação atualizada, dispara as notificações e alimenta Comprar. Como chama a função o tempo todo, o projeto também não pausa por falta de uso.
