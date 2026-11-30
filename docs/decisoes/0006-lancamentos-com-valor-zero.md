# 0006: Lançamentos no Bling com valor zero

## Situação
Aceita

## Data
2026-11-16 (regra em vigor desde a reescrita)

## Contexto
O WMS mostra valores (custo do fornecedor no Bling, ou preço de venda quando não há custo) para priorizar a contagem e dar noção do tamanho das diferenças. Só que um lançamento de estoque no Bling com preço e custo altera o custo médio e os relatórios financeiros de lá.

## Decisão
Todo lançamento do WMS no Bling, entrada (E) ou saída (S), vai com `preco` e `custo` = 0. Os valores aparecem só nas telas do WMS.

## Alternativas
Não ficaram registradas.

## Consequências
- O WMS não mexe no custo médio nem nos relatórios de valor do Bling.
- A entrada de compra pelo Recebimento também vai com valor zero. O custo da compra tem de vir da nota ou do pedido de compra no Bling, não do WMS.
