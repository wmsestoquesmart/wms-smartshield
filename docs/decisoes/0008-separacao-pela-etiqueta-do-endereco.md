# 0008: Separar bipando a etiqueta do endereço, não o produto

## Situação
Aceita

## Data
2026-11-16

## Contexto
O produto já é conferido na bancada (no Checkout do Bling e, depois, pelo celular). Na prateleira, o erro mais comum é pegar do lugar errado, e muitos produtos, como os filmes, são parecidos entre si.

## Decisão
Cada linha da separação é confirmada bipando a **etiqueta de um endereço do produto** e confirmando a quantidade. Bipar o produto também vale (ele é conferido). Produto sem endereço exige confirmação manual. A quantidade separada é descontada do endereço.

## Alternativas
- Bipar cada unidade do produto na prateleira: descartada, porque repete a conferência da bancada e é lento para dezenas de filmes.

## Consequências
- Endereçar e etiquetar o estoque virou pré-requisito para a separação funcionar bem.
- A quantidade por endereço se atualiza sozinha conforme a gente separa.
- Lote (18/11/2026): a mesma regra vale com as quantidades de vários pedidos somadas.
