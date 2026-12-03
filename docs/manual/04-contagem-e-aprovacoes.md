# Contagem e aprovações

## Contagem do dia

Quem vê: o administrador e quem tem a tela **Contagem do dia** ligada em Administração › Usuários (desde 03/12/2026 ela não vem mais ligada para o operador).

Todo dia o WMS escolhe alguns produtos para contar (padrão 8; o admin muda na engrenagem **Ajustes** ao lado do título Contagem do dia). Vai primeiro quem está há mais tempo sem contar e, no empate, o de maior valor. Entram só produtos ligados no WMS, com estoque próprio e com SKU. Caixa de película (kit virtual) nunca entra: conta-se o filme. A lista segue o caminho do estoque (rua, profundidade, lado, nível), e produto sem endereço fica no fim.

**Faltou na separação** (02/12/2026): quando alguém registra "Faltou na prateleira" na Separação, o produto entra na lista de hoje na hora, marcado **faltou** (caixa de película: entra o filme), mesmo que o produto esteja desligado no WMS (ex.: componente de kit). Produto sem SKU não entra. Se ele já tinha sido contado hoje, precisa contar de novo. Nos dias seguintes ele entra antes dos outros (como a recontagem) até ser contado.

Como contar:

1. Abra o produto, vá ao endereço e conte.
2. Digite a quantidade. A contagem é cega: o saldo do Bling só aparece depois de confirmar, para não influenciar.
3. Se bater, pronto. Se der diferença (qualquer uma, pequena ou grande), ela vai para Aprovações.

- **Produto em 2 ou mais endereços:** aparece um campo para cada endereço. Bipe a etiqueta (ou toque no endereço), conte o que tem ali e digite. O total soma sozinho e é ele que vai para a contagem, que continua cega. A quantidade de cada endereço também é atualizada em Endereços, inclusive 0 (o endereço com 0 não é tirado; isso se faz em Endereços). Com o leitor, bipe a etiqueta, digite a quantidade e bipe a próxima etiqueta direto: o WMS leva o bipe para o campo de leitura sem apagar o número. Enter na quantidade volta o cursor para a leitura. Etiqueta errada (ou um código que não é etiqueta) toca o som de erro e mostra um aviso vermelho com os endereços certos; o campo de leitura fica vazio para o próximo bipe.
- **Película:** o filme de uma caixa ligada entra na contagem com o nome da caixa. Conte em caixas (pode usar vírgula: 12,6 = 12 caixas e 30 filmes de uma caixa de 50). O WMS converte para filmes e compara com o Bling.

O **histórico de contagens** fica no fim da tela: as contagens feitas, com quem contou, quando e como ficou (bateu, em aprovação, ajustado, recontar). Quem aprova vê as de todo mundo; o operador vê só as suas ("Minhas contagens"). O saldo do Bling e a diferença só aparecem para quem tem a permissão "Ver o saldo do Bling", para a contagem continuar cega. O botão **Filtros** escolhe o período: todas, hoje, últimos 7, 30 ou 90 dias (o celular lembra a escolha), ou **Escolher os dias…**, que abre um calendário: toque no primeiro dia e depois no último (os dois contam; até 1 ano). A faixa de dias não fica guardada. **Ver mais** mostra as mais antigas.

## Aprovações (admin)

Aqui ficam três tipos de pendência:

| Tipo | De onde vem | Ao aprovar |
|---|---|---|
| Contagem | Contagem do dia ou "Corrigir quantidade" em Produtos | lança **a diferença** no Bling (nunca o total) |
| Saída | Saída rápida de operador | lança a saída no Bling |
| Entrada | Entrada rápida de operador | lança a entrada no Bling |

Recusar uma contagem marca como "recontar" (ou com a observação que você escrever). Nada muda no Bling sem um admin aprovar. O produto mandado para recontar entra **no topo da lista do dia seguinte**, marcado "recontagem", e fica lá até ser contado de novo (02/12/2026: antes ia para o fim da fila e só voltava semanas depois). No mesmo dia, dá para recontar pela própria lista.

Lança-se a diferença, e não o total, porque se houve uma venda entre a contagem e a aprovação, lançar o total apagaria essa venda. Veja [decisão 0005](../decisoes/0005-contagem-cega-e-aprovacao.md).

### Erros para resolver

Saída ou entrada (de operador aprovada, ou de admin direto) que o Bling recusou nos últimos 30 dias aparece no bloco **Erros para resolver**, com o motivo do Bling, quem lançou e quando. Antes, ela sumia de Aprovações sem jeito de tentar de novo.

- **Tentar de novo:** lança de novo no Bling. Dois toques ao mesmo tempo lançam uma vez só. Se o Bling recusar de novo, continua na lista com o motivo novo.
- O WMS não deixa tentar de novo em dois casos. Um é quando já houve uma saída (ou entrada) do mesmo produto depois do erro, provavelmente a mesma refeita pela Saída rápida (a tela mostra qual). O outro é quando o erro é incerto: o Bling caiu no meio, ou um kit ficou pela metade e não deu para desfazer. Nesse caso o card diz "O Bling pode ter lançado mesmo assim": confira o saldo no Bling e use **Resolvido por fora**.
- **Resolvido por fora:** para quando o estoque já foi acertado de outro jeito (no próprio Bling, por exemplo) ou o lançamento não é mais necessário. Não lança nada; guarda quem marcou e quando.
- O que veio do Recebimento não entra aqui (ele tem o próprio "tentar de novo" na nota), nem o brinde de pedido.
- Quem vê: admin, ou operador com a permissão Aprovações. No Início do admin, o card Aprovações mostra "N erros para resolver".
