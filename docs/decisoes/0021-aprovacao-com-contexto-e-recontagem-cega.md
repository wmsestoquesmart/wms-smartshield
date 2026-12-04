# 0021: Aprovação da contagem com contexto e valor; recontagem cega; ninguém aprova o próprio lançamento

## Situação
Aceita. Ajusta a [0005](0005-contagem-cega-e-aprovacao.md) em dois pontos (valor em R$ no cartão de aprovação e recontagem cega) e completa a [0017](0017-saida-de-operador-sempre-aprovada.md).

## Data
2026-12-03

## Contexto
A verificação geral de 01/12/2026 mostrou que o admin aprovava contagens "no escuro": o cartão mostrava só No Bling / Contado / Ajuste, sem a observação de quem contou, sem saber se vinha da contagem do dia ou da aba Produtos, e sem o valor da diferença. Recontar e Recusar agiam com um toque, sem motivo. Um operador com a permissão Aprovações conseguia aprovar a própria saída. Quem digitava errado na contagem não podia contar de novo enquanto ela esperava aprovação. Na recontagem, o saldo do Bling aparecia logo depois de confirmar, e quem recontava podia só digitar esse número. O acerto de saldo não contava como contagem e não pedia motivo.

## Decisão
- **Cartão da contagem com contexto:** origem (contagem do dia, recontagem, faltou na separação, aba Produtos), observação de quem contou, o número de antes quando a pessoa contou de novo e a última contagem do produto. Coluna `contagens.origem` (DIA, RECONTAGEM, FALTOU, PRODUTOS, ACERTO) e `contagens.anterior`.
- **Valor em R$ volta a aparecer, só como informação:** a diferença pelo custo do produto (regra 2), só para o admin e quem tem a permissão "Ver o saldo do Bling". A 0005 tirou "limites e valores em reais" da contagem e da aprovação; o que continua valendo dela é que **nenhum valor decide nada sozinho** (não há ajuste automático) e nada de valor vai para o Bling (lançamentos com preço e custo 0, decisão 0006).
- **Recontar e Recusar pedem confirmação e motivo** (opções prontas + texto; "Outro" exige texto). O motivo da recontagem fica em `contagens.motivo_decisao` e aparece no histórico e na linha da recontagem; o da recusa de saída/entrada fica no lançamento ("recusado por Fulano · motivo") e quem lançou vê no histórico.
- **Ninguém aprova o próprio lançamento:** quem não é admin não aprova nem recusa saída, entrada ou contagem feita por ele mesmo (o servidor recusa; a tela esconde os botões). O admin continua podendo, porque hoje só o Eduardo conta e ele é admin.
- **Contar de novo** uma contagem que espera aprovação: a nova substitui a anterior (`SUBSTITUIDO`, decisão 0015) e guarda o número de antes e quem contou (`contagens.anterior`, `contagens.anterior_por`) para o admin ver. Para quem não é admin, a nova vai para Aprovações **mesmo que bata com o Bling** (vale também para a recontagem pedida pelo admin): na primeira contagem a pessoa já viu o saldo do Bling, e sem isso bastaria digitá-lo para a falta sumir sem ninguém aprovar. Aprovar uma contagem que bate não lança nada. Nem quem contou nem quem teve a contagem substituída aprova a nova. Contar, substituir e aprovar usam a mesma trava (401), para uma aprovação não acontecer no meio de uma contagem nova do mesmo produto.
- **Recontagem cega:** na recontagem e no "contar de novo" da própria contagem, para quem não tem a permissão "Ver o saldo do Bling", o servidor não devolve o saldo do Bling nem a diferença, até um admin decidir; o cartão da própria pessoa em Aprovações também vem sem eles. O admin e quem vê o saldo recebem o resultado completo. A contagem normal continua mostrando o saldo depois de confirmar (0005).
- **Acerto de saldo pede motivo e vale como contagem:** Inventário / conferência, Avaria achada, Erro de lançamento ou Outro (com texto). O acerto grava uma contagem com status `ACERTO` (igual ao Bling: `OK`), atualiza a data da última contagem e tira o produto da recontagem e do "faltou". A contagem do produto que esperava aprovação sai de Aprovações (`SUBSTITUIDO`, "substituída pelo acerto de saldo"): o saldo já foi acertado, e aprová-la lançaria a diferença de novo.

## Alternativas
- Esconder o saldo do Bling depois de toda contagem para quem não tem a permissão "saldo": mais rígido, mas muda o dia a dia de quem conta. Ficou só para a recontagem e o "contar de novo", onde o risco de "digitar o número do Bling" é real.
- Bloquear o próprio lançamento também para o admin: hoje só há um admin que conta; travaria a operação.

## Consequências
- O admin decide com mais informação; o operador sabe por que foi recusado.
- O SQL novo é só `alter table contagens add column if not exists` (origem, anterior, anterior_por, motivo_decisao): contagens antigas aparecem sem origem (as da aba Produtos são reconhecidas pela observação).
- Indicadores de acurácia passam a contar o acerto de saldo como uma contagem com diferença.

## Confirmado pelo Danilo e pelo Eduardo (04/12/2026)
- O produto não pode sair da prateleira antes de o Bling dar a baixa. Por isso a contagem não acusa "falta" por causa de pedido já separado que o Bling ainda não baixou, e o cartão da aprovação não precisa mostrar "em pedidos separados".
