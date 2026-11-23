# 0001: O Bling é o estoque oficial; o WMS não guarda saldo

## Situação
Aceita

## Data
2026-11-14 (desde o WMS antigo em Apps Script; mantida na reescrita de 16/11/2026)

## Contexto
A Smart Shield já vende, fatura e baixa estoque pelo Bling (pedidos, NF-e, kits virtuais). Um segundo saldo, guardado no WMS, teria de ser reconciliado com o Bling o tempo todo, e qualquer divergência viraria dúvida sobre qual número vale.

## Decisão
O WMS **lê** o saldo do Bling e **lança** entradas e saídas no Bling (`POST /estoques`). Nenhuma tabela do WMS guarda saldo oficial. A quantidade por endereço (`produto_enderecos.quantidade`) é auxiliar, só para saber onde está o quê.

## Alternativas
- **Saldo próprio no WMS sincronizado com o Bling:** descartada; duas fontes de verdade e reconciliação constante.
- **Trocar o Bling por um ERP com WMS embutido:** fora de questão; o Bling cobre faturamento e marketplaces.

## Consequências
- Ajustes lançam **diferenças**, não saldos absolutos ([0005](0005-contagem-cega-e-aprovacao.md)).
- Kit virtual não tem saldo no Bling: toda baixa vai para os componentes.
- O WMS depende do Bling estar no ar e conectado; sem ele, as telas que mostram saldo ou lançam não funcionam.
- O limite de 3 requisições/s do Bling exige pausas e lotes.
