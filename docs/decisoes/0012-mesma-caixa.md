# 0012: Mesma caixa: só o pedido com frete imprime

## Situação
Aceita

## Data
2026-11-21

## Contexto
O mesmo cliente às vezes tem dois pedidos (ex.: a máquina num e os acessórios em outro, cada um com sua nota), mas o frete foi pago num só. Conferir separado gerava duas etiquetas e duas caixas.

## Decisão
- Na conferência, pedidos do mesmo cliente ainda não conferidos aparecem juntos. "Sim, mesma caixa" confere todos de uma vez; todos precisam estar separados.
- Ao concluir, **só o pedido que tem o frete** imprime etiqueta de envio e DANFE (com a faixa "Pedido #X"). O WMS descobre qual é tentando a etiqueta de cada pedido; erro de etiqueta do pedido sem frete não vira aviso.
- Todos mudam de situação no Bling.

## Alternativas
- **Uma etiqueta de envio e também a DANFE do outro pedido:** foi a primeira versão (21/11/2026), trocada no mesmo dia; a caixa sai só com a etiqueta e a DANFE do pedido da máquina.

## Consequências
- A nota do pedido dos acessórios não sai impressa na caixa.
