# Comprar (antes "Vai acabar"): ritmo de saída, dias de estoque e sugestão de compra (21/11/2026)

## Por quê
Comprar antes de faltar. O fornecedor é da China: a compra leva cerca de 6 meses para chegar, e eles fazem uns 4 pedidos por ano. Por isso a previsão precisa olhar 7 a 8 meses à frente. O Eduardo pediu e aprovou: primeiro o "Vai acabar", depois a ampliação para agente de compra, numa conversa paralela.

## Caminho
Opção 1: buscar no Bling os pedidos de venda e manter atualizado. Ficaram de fora:
- só o que passa pelo WMS: tem poucos dias de histórico;
- foto diária do saldo: começa do zero e as entradas de compra atrapalham.

## Regras
- **Histórico: 12 meses** (`RITMO_JANELA = 365`), para pegar a sazonalidade.
  - O cron lista os pedidos de venda: 12 meses na 1ª vez; depois os últimos 15 dias a cada 6 h, para pegar cancelamentos.
  - Lê os itens do mais novo para o mais antigo (`ritmoPasso`: por rodada, no máximo 4 páginas da lista OU 40 pedidos lidos OU só o recálculo, porque o plano Free corta a função com ~2 s de CPU).
- **Ritmo por dia** = o maior entre:
  - a média dos últimos 90 dias;
  - a média de 12 meses;
  - a média do mesmo período do ano passado, de hoje até a compra chegar (prazo + folga). Essa terceira só entra com 12 meses completos.

  Escolha do desenvolvedor: a média de 30 dias saiu, porque oscila demais para uma compra que cobre 9 meses.
  - Pedido cancelado (situação 12) não conta.
  - Kit virtual vira componentes × quantidade: a caixa de película conta nos filmes.
  - Só calcula com 7 ou mais dias de histórico completo. Recalcula a cada 30 min, ou no botão.
- **Prazos** (config, ajustáveis na própria tela Comprar, que é só do admin):
  - entrega `COMPRA_PRAZO` = 180 dias;
  - folga para atraso `COMPRA_FOLGA` = 45 dias;
  - intervalo entre pedidos `COMPRA_INTERVALO` = 90 dias.
- **A caminho:** pedidos de compra do Bling em aberto (0) ou em andamento (3), lidos com `GET /pedidos/compras` e o detalhe de cada um.
  - Precisa do escopo **Pedidos de Compra** no app do Bling.
  - Sem o escopo, a caminho = 0 e a tela avisa.
  - Kit no pedido de compra vira componentes.
- **Classificação:** dias = (saldo + a caminho) / ritmo.
  - Escolha do desenvolvedor: o pedido original usava só o saldo. Com o que está a caminho incluído, um produto já comprado não fica vermelho pedindo para comprar de novo, com sugestão 0.
  - Vermelho, "comprar agora": dias < prazo + folga.
  - Amarelo, "em breve": dias < prazo + folga + 30.
  - Verde: o resto.
  - **Pedir até** = hoje + (dias − prazo − folga). Se a data já passou, a tela mostra "Pedir já".
- **Quantidade sugerida** = ritmo × (prazo + folga + intervalo) − saldo − a caminho, arredondada para cima. Se der negativa, fica 0.

## Tela
- **Comprar** (menu do admin): resumo com "N para comprar agora", o aviso de escopo e o andamento da carga.
- Filtros: Comprar agora, Em breve, Todos. Também tem busca.
- Cada produto mostra:
  - a quantidade sugerida;
  - o motivo ("Acaba em ~4 meses; a compra leva 6 meses");
  - pedir até;
  - saldo, ritmo e o que está a caminho.
- Botão **"Copiar lista para o fornecedor"**: copia um texto com SKU, quantidade e nome dos vermelhos e amarelos com sugestão maior que 0.
- **Início do admin:** "N produtos para comprar agora", só quando N > 0.
- **Onde fica** (todos): "Acaba em ~N meses · sai X/dia".

## Filme em caixas (pedido do Eduardo, 21/11)
Na empresa a unidade é a caixa, não o filme. Filme mostra saldo, saída/dia, a caminho e sugestão em caixas (43 filmes = 0,86 cx), pela maior caixa de película dele (kit virtual de 1 componente; com 25 e 50, vale a de 50). A sugestão sai em caixas inteiras e a lista copiada usa o SKU da caixa ("CXCELHD50 — 12 cx (600 filmes)").

## Fora do escopo
- Lote mínimo do fornecedor e arredondamento por caixa.
- Prazo diferente por fornecedor.
- Gerar o pedido de compra no Bling.
- Notificação no celular.
