# Comprar e Indicadores (admin)

## Comprar

Diz o que precisa ser comprado, pensando que o fornecedor está na China e a mercadoria demora a chegar.

**De onde vêm os números**

- O WMS lê os pedidos de venda do Bling (12 meses na primeira vez; depois, a cada 6 horas, os últimos 15 dias para pegar cancelamentos). Pedido cancelado não conta. Caixa de película conta como filmes.
- **Saída por dia** = a maior entre: média dos últimos 90 dias, média de 12 meses e média do mesmo período do ano passado até a compra chegar (esta só quando há 12 meses completos de histórico).
- **A caminho** = pedidos de compra em aberto ou em andamento no Bling. Precisa do escopo "Pedidos de Compra" no app do Bling; sem ele, a caminho fica 0 e a tela avisa.

**Prazos** (editáveis na própria tela): prazo de chegada **180** dias, folga **45** dias, intervalo entre compras **90** dias.

**Cores**

- Dias que dura = (saldo + a caminho) ÷ saída por dia.
- **Vermelho, comprar agora:** dura menos que prazo + folga.
- **Amarelo, em breve:** dura menos que prazo + folga + 30 dias.
- **Verde:** o resto.
- **Pedir até** = hoje + (dias que dura − prazo − folga).

**Sugestão de compra** = saída por dia × (prazo + folga + intervalo) − saldo − a caminho (nunca negativa).

**Filme em caixas:** filme aparece em caixas (43 filmes = 0,86 caixa de 50), pela maior caixa de película dele. A sugestão é arredondada para caixas inteiras.

**Marcar o que vai pedir agora:** toque no produto para marcar (a caixinha fica laranja); toque de novo para desmarcar. "Marcar vermelhos e amarelos" marca os sugeridos de uma vez; "Desmarcar" limpa. A marcação fica guardada no aparelho, e o filtro tem "Só os marcados".

**Copiar** gera SKU + quantidade **só dos marcados**; sem nada marcado, copia os vermelhos e amarelos, como antes (filme sai com o SKU da caixa). Produto marcado sem quantidade sugerida sai com "___" para preencher.

**Baixar Excel** gera uma planilha (.xlsx) com a mesma lista do Copiar (os marcados ou, sem marcados, os vermelhos e amarelos): SKU, produto, quantidade (filme em caixas, com o total de filmes), situação, "pedir até", saldo, saída por dia e a caminho. No computador o arquivo vai para Downloads; no app do celular ele abre direto (dali dá para compartilhar). Precisa de internet.

O Início do admin mostra "N produtos para comprar agora". Em Endereços › Onde fica aparece "Acaba em ~N meses".

## Indicadores

- Separação por dia e por pessoa, e tempo médio.
- Acurácia das contagens.
- Curva ABC com endereço.
- Saídas por motivo.
- Ocupação dos endereços.
