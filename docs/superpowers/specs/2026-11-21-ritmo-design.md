# Vai acabar: ritmo de saída e dias de estoque (21/11/2026)

## Por quê
Ver a falta chegando e comprar antes. Pedido do Eduardo, escolhido na conversa sobre melhorias do WMS.

## O que é
Para cada produto físico, o WMS calcula quanto sai por dia e em quantos dias acaba com o saldo atual do Bling.

## Caminho escolhido
Opção 1: buscar no Bling os pedidos de venda dos últimos 90 dias e manter atualizado.

As outras opções ficaram de fora:
- só o que passa pelo WMS: tem poucos dias de histórico;
- foto diária do saldo: começa do zero e as entradas de compra atrapalham.

## Como funciona
- **Carga e atualização:** o agendamento de 2 min (cron) ganha um passo extra, com cerca de 20 s por vez.
  1. Lista os pedidos de venda, todas as situações. Na primeira vez, 90 dias; depois, os últimos 15 dias a cada 6 h, para pegar cancelamentos.
  2. Busca os itens dos pedidos ainda não lidos, do mais novo para o mais antigo. Assim o ritmo de 30 dias fica pronto primeiro.
- **Tabela `vendas`:** guarda pedido, data, situação e itens.
- **Conta:**
  - pedido cancelado (situação 12) não conta;
  - kit virtual vira componentes × quantidade, porque o que acaba é o filme;
  - ritmo/dia = o maior entre a média de 30 dias e a de 90 dias. A escolha pelo maior é minha: avisa mais cedo quando as vendas sobem.
  - Só calcula quando há pelo menos 7 dias completos de histórico.
- **Tabela `ritmo`:** guarda por produto: por dia, saldo do Bling (`saldoFisicoTotal`) e dias. Recalcula a cada 30 min.
- **Tela:**
  - admin: lista "Vai acabar" (menu), do que acaba primeiro;
  - Início do admin: aviso quando algum produto fica abaixo do limite. O limite padrão é 15 dias (`RITMO_DIAS`) e muda em Administração › Separação;
  - "Onde fica" (todos): "acaba em ~N dias" no produto.

## Fora do escopo
- Sugestão de quantidade de compra.
- Prazo de entrega de cada fornecedor.
- Notificação no celular.
