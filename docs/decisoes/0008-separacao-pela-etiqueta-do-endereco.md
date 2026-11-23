# 0008: Separar bipando a etiqueta do endereço, não o produto

## Situação
Aceita

## Data
2026-11-16

## Contexto
A conferência do produto já acontece na bancada (Checkout do Bling e, depois, pelo celular). Na prateleira, o erro mais comum é pegar do lugar errado, e muitos produtos (filmes, por exemplo) são parecidos entre si.

## Decisão
Cada linha da separação é confirmada bipando a **etiqueta de um endereço do produto** e confirmando a quantidade. Bipar o produto também é aceito (ele é conferido). Produto sem endereço exige confirmação manual. A quantidade separada é descontada do endereço.

## Alternativas
- **Bipar cada unidade do produto na prateleira:** descartada; repete a conferência da bancada e é lenta para dezenas de filmes.

## Consequências
- Endereçar e etiquetar o estoque passou a ser pré-requisito para a separação funcionar bem.
- A quantidade por endereço se mantém atualizada sozinha conforme se separa.
- Lote (18/11/2026): a mesma regra vale com as quantidades de vários pedidos somadas.
