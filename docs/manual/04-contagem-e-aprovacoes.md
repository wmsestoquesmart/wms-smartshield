# Contagem e aprovações

## Contagem do dia

Quem vê: o administrador e quem tem a tela **Contagem do dia** ligada em Administração › Usuários (desde 03/12/2026 ela não vem mais ligada para o operador).

Todo dia o WMS escolhe alguns produtos para contar (padrão 8; o admin muda na engrenagem **Ajustes** ao lado do título Contagem do dia). Vai primeiro quem está há mais tempo sem contar e, no empate, o de maior valor. Entram só produtos ligados no WMS, com estoque próprio e com SKU. Caixa de película (kit virtual) nunca entra: conta-se o filme. A lista segue o caminho do estoque (rua, profundidade, lado, nível), e produto sem endereço fica no fim.

**Faltou na separação** (02/12/2026): quando alguém registra "Faltou na prateleira" na Separação, o produto entra na lista de hoje na hora, marcado **faltou** (caixa de película: entra o filme), mesmo que o produto esteja desligado no WMS (ex.: componente de kit). Produto sem SKU não entra. Se ele já tinha sido contado hoje, precisa contar de novo. Nos dias seguintes ele entra antes dos outros (como a recontagem) até ser contado.

Como contar:

1. Abra o produto, vá ao endereço e conte.
2. Digite a quantidade. A contagem é cega: o saldo do Bling só aparece depois de confirmar, para não influenciar.
3. Se bater, pronto. Se der diferença (qualquer uma, pequena ou grande), ela vai para Aprovações.
4. **Contar o próximo** (04/12/2026): depois de confirmar, a tela desce sozinha até o resultado (bateu ou foi para aprovação) e esconde o formulário já enviado. O botão principal é **"Contar o próximo: <produto> · <endereço>"**: o próximo da lista de hoje, na ordem do caminho, que ainda não foi contado. Ele abre direto a contagem desse produto, sem voltar para a lista. Quando não falta nenhum, aparece **"Contagem de hoje terminada"**. "Voltar para a lista" continua embaixo. O botão mostra só o nome e o endereço: a contagem continua cega.

- **Contou ou digitou errado?** (03/12/2026) Enquanto a contagem espera aprovação, dá para contar de novo: toque no produto na lista (o selo "em aprovação" diz "toque para contar de novo") ou no botão **Contei errado, contar de novo** logo depois de confirmar. A contagem nova substitui a anterior. O administrador vê no cartão que foi contado de novo e qual era o número antes (e quem contou, se foi outra pessoa).
- **Contar de novo sempre passa pelo administrador:** para quem não é admin, a contagem nova vai para Aprovações **mesmo que bata com o Bling**. Na primeira vez a pessoa já viu o saldo do Bling; sem isso, bastaria digitá-lo para a falta sumir sem ninguém olhar. Vale também para a recontagem que o admin pediu. Aprovar uma contagem que bate não lança nada no Bling. O admin, quando conta de novo, não precisa de aprovação.
- **Recontagem continua cega** (03/12/2026): na recontagem (produto que o admin mandou recontar) e no "contar de novo" da própria contagem, o saldo do Bling **não aparece** nem depois de confirmar, para quem não tem a permissão "Ver o saldo do Bling". A tela diz só que a contagem foi para o administrador conferir. O admin (e quem vê o saldo) vê o resultado completo. A linha da recontagem mostra o motivo que o admin escreveu (cortado com "…" se for longo; o endereço aparece primeiro).
- **Acerto de saldo também conta** (03/12/2026): quando o admin acerta o saldo em Entrada e saldo, o produto fica como contado hoje, sai da recontagem e do "faltou", e o acerto aparece no histórico de contagens como "acerto de saldo". Se o produto tinha uma contagem esperando aprovação, ela sai de Aprovações (fica no histórico como "substituída pelo acerto de saldo").

- **Produto em 2 ou mais endereços:** aparece um campo para cada endereço. Bipe a etiqueta (ou toque no endereço), conte o que tem ali e digite. O total soma sozinho e é ele que vai para a contagem, que continua cega. A quantidade de cada endereço também é atualizada em Endereços, inclusive 0 (o endereço com 0 não é tirado; isso se faz em Endereços). Com o leitor, bipe a etiqueta, digite a quantidade e bipe a próxima etiqueta direto: o WMS leva o bipe para o campo de leitura sem apagar o número. Enter na quantidade volta o cursor para a leitura. Etiqueta errada (ou um código que não é etiqueta) toca o som de erro e mostra um aviso vermelho com os endereços certos; o campo de leitura fica vazio para o próximo bipe.
- **Película:** o filme de uma caixa ligada entra na contagem com o nome da caixa. Conte em caixas (pode usar vírgula: 12,6 = 12 caixas e 30 filmes de uma caixa de 50). O WMS converte para filmes e compara com o Bling.

O **histórico de contagens** fica no fim da tela: as contagens feitas, com quem contou, quando, de onde veio (recontagem, faltou na separação, aba Produtos) e como ficou (bateu, em aprovação, ajustado, recontar, acerto de saldo, substituída). A contagem substituída (alguém contou de novo, ou o saldo foi acertado) também aparece, para ninguém perder o número de antes. Na recontagem aparece quem pediu e o motivo. Quem aprova vê as de todo mundo; o operador vê só as suas ("Minhas contagens"). O saldo do Bling e a diferença só aparecem para quem tem a permissão "Ver o saldo do Bling", para a contagem continuar cega. O botão **Filtros** escolhe o período: todas, hoje, últimos 7, 30 ou 90 dias (o celular lembra a escolha), ou **Escolher os dias…**, que abre um calendário: toque no primeiro dia e depois no último (os dois contam; até 1 ano). A faixa de dias não fica guardada. **Ver mais** mostra as mais antigas, de 50 em 50 (até 1.000 linhas); quando não veio tudo, o fim da lista diz "Mostrando 50 de 230" (03/12/2026: antes parava em 100 sem avisar).

## Aprovações (admin)

Aqui ficam três tipos de pendência:

| Tipo | De onde vem | Ao aprovar |
|---|---|---|
| Contagem | Contagem do dia ou "Corrigir quantidade" em Produtos | lança **a diferença** no Bling (nunca o total) |
| Saída | Saída rápida de operador | lança a saída no Bling |
| Entrada | Entrada rápida de operador | lança a entrada no Bling |

**O cartão da contagem** (03/12/2026) mostra, além de No Bling / Contado / Ajuste: de onde veio (contagem do dia, recontagem, faltou na prateleira na separação ou correção pela aba Produtos), a observação de quem contou, se a pessoa contou de novo (e o número de antes; se foi outra pessoa, "Substituiu a contagem de Fulano, que tinha contado N") e a última contagem do produto. Contagem que bateu com o Bling (contou de novo e deu igual) mostra "Bateu com o Bling: nada a lançar"; **Confirmar** não lança nada. O bloco chama "Contagens para conferir". Quem tem a permissão "Ver o saldo do Bling" (e o admin) vê também o **valor da diferença em R$**, pelo custo do produto no Bling (regra 2; nada de valor vai para o Bling). Veja [decisão 0021](../decisoes/0021-aprovacao-com-contexto-e-recontagem-cega.md).

**Recontar e Recusar pedem confirmação e motivo** (03/12/2026): abre uma janela com motivos prontos (contagem: "Conte de novo com calma", "Pode ter produto em outro lugar", "Quantidade parece errada", "Outro"; saída/entrada: "Quantidade errada", "Já foi lançado de outro jeito", "Produto errado", "Outro") e um campo para explicar (obrigatório em "Outro"). Quem lançou vê o motivo: na contagem, no histórico de contagens e na linha da recontagem; na saída ou entrada, tocando em "recusado" no histórico.

**Ninguém aprova o próprio lançamento** (03/12/2026): o operador com a permissão Aprovações não aprova nem recusa a saída, a entrada ou a contagem que ele mesmo fez. O cartão aparece sem os botões, com "Outra pessoa precisa aprovar", e o servidor também recusa. Vale também para quem teve a contagem substituída por outra pessoa. O cartão da própria pessoa vem sem o saldo do Bling e sem a diferença. O número no alto ("N esperando você") conta só o que ela pode decidir; as dela aparecem à parte ("1 seu esperando outra pessoa"). O admin continua podendo.

Recusar uma contagem marca como "recontar", com o motivo escolhido. Nada muda no Bling sem um admin aprovar. O produto mandado para recontar entra **no topo da lista do dia seguinte**, marcado "recontagem", e fica lá até ser contado de novo (02/12/2026: antes ia para o fim da fila e só voltava semanas depois). No mesmo dia, dá para recontar pela própria lista.

Lança-se a diferença, e não o total, porque se houve uma venda entre a contagem e a aprovação, lançar o total apagaria essa venda. Veja [decisão 0005](../decisoes/0005-contagem-cega-e-aprovacao.md).

### Erros para resolver

Saída ou entrada (de operador aprovada, ou de admin direto) que o Bling recusou nos últimos 30 dias aparece no bloco **Erros para resolver**, com o motivo do Bling, quem lançou e quando. Antes, ela sumia de Aprovações sem jeito de tentar de novo.

- **Tentar de novo:** lança de novo no Bling. Dois toques ao mesmo tempo lançam uma vez só. Se o Bling recusar de novo, continua na lista com o motivo novo.
- O WMS não deixa tentar de novo em dois casos. Um é quando já houve uma saída (ou entrada) do mesmo produto depois do erro, provavelmente a mesma refeita pela Saída rápida (a tela mostra qual). O outro é quando o erro é incerto: o Bling caiu no meio, ou um kit ficou pela metade e não deu para desfazer. Nesse caso o card diz "O Bling pode ter lançado mesmo assim": confira o saldo no Bling e use **Resolvido por fora**.
- **Quando o Bling pode ter lançado** (29/12/2026, [decisão 0027](../decisoes/0027-lancamento-incerto-nao-repete.md)): se o Bling responde com erro de servidor ou a conexão cai na volta, o WMS não sabe se lançou e **não deixa repetir**. Isso vale para a saída e a entrada do admin (tocar de novo responde "já foi tentado e pode ter entrado no Bling") e para a aprovação de contagem: a contagem fica aprovada e o ajuste aparece aqui, como a saída ou entrada que ele é, com o motivo "Contagem (falta)" ou "Contagem (sobra)". Confira o saldo no Bling; se não entrou, acerte o saldo; depois toque em **Resolvido por fora**. Se o Bling recusou de verdade (por exemplo, "Saldo insuficiente"), nada fica marcado: a contagem continua esperando aprovação.
- **Resolvido por fora:** para quando o estoque já foi acertado de outro jeito (no próprio Bling, por exemplo) ou o lançamento não é mais necessário. Não lança nada; guarda quem marcou e quando.
- **Interrompido: confira no Bling** (03/12/2026): saída ou entrada que foi aprovada (ou "tentar de novo") e ficou parada no meio por mais de 5 minutos, porque a conexão (ou o servidor) caiu enquanto falava com o Bling. Ninguém sabe se o Bling lançou. O WMS **nunca lança de novo sozinho**. Veja no Bling (histórico de estoque do produto) se entrou:
  - entrou: toque em **Resolvido por fora**;
  - não entrou: só o **admin** vê **"Já conferi: não entrou, tentar de novo"**. A janela avisa que, se tinha entrado, lança em dobro, e só libera o botão depois de marcar "Conferi no Bling: este lançamento não entrou".
  - No histórico de quem lançou, ele aparece como "não confirmado" (tocar explica).
- O que veio do Recebimento não entra aqui (ele tem o próprio "tentar de novo" na nota), nem o brinde de pedido.
- Quem vê: admin, ou operador com a permissão Aprovações. No Início do admin, o card Aprovações mostra "N erros para resolver".
