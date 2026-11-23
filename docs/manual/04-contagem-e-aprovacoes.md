# Contagem e aprovações

## Contagem do dia (todos)

Todo dia o WMS escolhe alguns produtos para contar (padrão **8**, ajustável em Administração › Regras).

- Vai primeiro quem está **há mais tempo sem contar**; no empate, o de maior valor.
- Entram só produtos **ligados no WMS**, com estoque próprio e com SKU. Caixa de película (kit virtual) nunca entra: conta-se o filme.
- A lista segue o **caminho do estoque** (rua, profundidade, lado, nível). Produto sem endereço fica no fim.

Como contar:

1. Abra o produto, vá ao endereço e conte.
2. Digite a quantidade. A contagem é **cega**: o saldo do Bling só aparece **depois** de confirmar, para não influenciar.
3. Se bater, pronto. Se der diferença (qualquer uma, pequena ou grande), ela vai para **Aprovações**.

- **Película:** o filme de uma caixa ligada entra na contagem com o nome da caixa. Conte **em caixas** (pode usar vírgula: 12,6 = 12 caixas e 30 filmes de uma caixa de 50); o WMS converte para filmes e compara com o Bling.

## Aprovações (admin)

Aqui ficam três tipos de pendência:

| Tipo | De onde vem | Ao aprovar |
|---|---|---|
| Contagem | Contagem do dia ou "Corrigir quantidade" em Produtos | lança **a diferença** no Bling (nunca o total) |
| Saída | Saída rápida de operador | lança a saída no Bling |
| Entrada | Entrada rápida de operador | lança a entrada no Bling |

- **Recusar** uma contagem marca como "recontar" (ou com a observação que você escrever).
- Por que lançar a diferença e não o total: se houve uma venda entre a contagem e a aprovação, lançar o total apagaria essa venda. Veja [decisão 0005](../decisoes/0005-contagem-cega-e-aprovacao.md).
- Nada muda no Bling sem um admin aprovar.
