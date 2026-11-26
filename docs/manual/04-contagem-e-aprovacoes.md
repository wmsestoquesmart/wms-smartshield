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

- **Produto em 2 ou mais endereços:** aparece um campo para cada endereço. Bipe a etiqueta (ou toque no endereço), conte o que tem ali e digite; o total soma sozinho e é ele que vai para a contagem (continua cega). A quantidade de cada endereço também é atualizada em Endereços, inclusive **0** (o endereço com 0 não é tirado: isso se faz em Endereços). Com o leitor: bipe a etiqueta, digite a quantidade e bipe a próxima etiqueta direto (o WMS leva o bipe para o campo de leitura sem apagar o número); Enter na quantidade volta o cursor para a leitura.
- **Película:** o filme de uma caixa ligada entra na contagem com o nome da caixa. Conte **em caixas** (pode usar vírgula: 12,6 = 12 caixas e 30 filmes de uma caixa de 50); o WMS converte para filmes e compara com o Bling.

**Histórico de contagens** (no fim da tela): as contagens feitas, com quem contou, quando e como ficou (bateu, em aprovação, ajustado, recontar). Quem aprova vê as de todas as pessoas; o operador vê só as suas ("Minhas contagens"). O saldo do Bling e a diferença só aparecem para quem tem a permissão "Ver o saldo do Bling" (a contagem continua cega). O botão **Filtros** escolhe o período: todas, hoje, últimos 7, 30 ou 90 dias (o celular lembra a escolha); **Ver mais** mostra as mais antigas.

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

### Erros para resolver

Saída ou entrada (de operador aprovada, ou de admin direto) que o **Bling recusou** nos últimos 30 dias aparece no bloco **Erros para resolver**, com o motivo do Bling, quem lançou e quando. Antes, ela sumia de Aprovações sem jeito de tentar de novo.

- **Tentar de novo:** lança de novo no Bling. Dois toques ao mesmo tempo lançam uma vez só. Se o Bling recusar de novo, continua na lista com o motivo novo.
- O WMS **não deixa tentar de novo** quando: já houve uma saída (ou entrada) do mesmo produto **depois** do erro (provavelmente a mesma, refeita pela Saída rápida: a tela mostra qual), ou o erro é **incerto** (o Bling caiu no meio, ou um kit ficou pela metade e não deu para desfazer). No incerto o card diz "O Bling pode ter lançado mesmo assim": confira o saldo no Bling e use Resolvido por fora.
- **Resolvido por fora:** quando o estoque já foi acertado de outro jeito (no próprio Bling, por exemplo) ou o lançamento não é mais necessário. Não lança nada; guarda quem marcou e quando.
- O que veio do **Recebimento** não entra aqui (ele tem o próprio "tentar de novo" na nota), nem o brinde do Checkout.
- Quem vê: admin, ou operador com a permissão **Aprovações**. No Início do admin, o card Aprovações mostra "N erros para resolver".
