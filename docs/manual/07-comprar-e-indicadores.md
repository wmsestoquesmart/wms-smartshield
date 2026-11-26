# Comprar e Indicadores (admin)

## Comprar

Diz o que precisa ser comprado, pensando que o fornecedor está na China e a mercadoria demora a chegar.

**De onde vêm os números**

- O WMS lê os pedidos de venda do Bling (12 meses na primeira vez; depois, a cada 6 horas, os últimos 15 dias para pegar cancelamentos). Pedido cancelado não conta. Caixa de película conta como filmes.
- **Saída por dia** = a maior entre: média dos últimos 90 dias, média de 12 meses e média do mesmo período do ano passado até a compra chegar (esta só quando há 12 meses completos de histórico).
- **A caminho** = pedidos de compra em aberto ou em andamento no Bling. Precisa do escopo "Pedidos de Compra" no app do Bling; sem ele, a caminho fica 0 e a tela avisa.

**Prazos** (o admin muda na engrenagem **Ajustes** no título do Comprar, que também tem "Recalcular agora"): prazo de chegada **180** dias, folga **45** dias, intervalo entre compras **90** dias.

**Cores**

- Dias que dura = (saldo + a caminho) ÷ saída por dia.
- **Vermelho, comprar agora:** dura menos que prazo + folga.
- **Amarelo, em breve:** dura menos que prazo + folga + 30 dias.
- **Verde:** o resto.
- **Pedir até** = hoje + (dias que dura − prazo − folga).

**Sugestão de compra** = saída por dia × (prazo + folga + intervalo) − saldo − a caminho (nunca negativa).

**Filme em caixas:** filme aparece em caixas (43 filmes = 0,86 caixa de 50), pela maior caixa de película dele. A sugestão é arredondada para caixas inteiras.

**No computador (tela larga)** a tela vira uma lista, um produto por linha:

- No alto, quatro números: **Comprar agora**, **Em breve**, **Em dia** e **A caminho**. Clicar num deles mostra só aqueles produtos; clicar de novo volta a mostrar todos.
- Cada linha tem a **barra de quanto o estoque dura** no ritmo de saída, de hoje até uns 14 meses. A parte cheia é o estoque; a parte listrada é o que já está a caminho. O **traço** é o limite para pedir (prazo de entrega + folga, 7,5 meses no padrão) e a faixa amarela logo depois é o "em breve". Barra que não passa do traço = comprar agora.
- À direita: **Pedir até** (ou "Pedir já") e quanto **comprar** (filme em caixas, com os filmes embaixo).
- Clicar na linha marca o produto, como a caixinha do celular. Parar o mouse em cima mostra a explicação ("Acaba em ~5 meses; a compra leva...").

No celular continua com os cards, a situação do estoque e os próximos pedidos, um embaixo do outro. O filme aparece com o nome da caixa nos dois.

**Marcar o que vai pedir agora:** toque no produto para marcar (a caixinha fica laranja); toque de novo para desmarcar. "Marcar vermelhos e amarelos" marca os sugeridos de uma vez; "Desmarcar" limpa. A marcação fica guardada no aparelho, e o filtro tem "Só os marcados".

**Copiar** gera SKU + quantidade **só dos marcados**; sem nada marcado, copia os vermelhos e amarelos, como antes (filme sai com o SKU da caixa). Produto marcado sem quantidade sugerida sai com "___" para preencher.

**Baixar Excel** gera uma planilha (.xlsx) com a mesma lista do Copiar (os marcados ou, sem marcados, os vermelhos e amarelos), só com duas colunas: **nome do produto** e **quantidade de filmes** (outro produto, em unidades). No computador o arquivo vai para Downloads; no app do celular ele abre direto (dali dá para compartilhar). Precisa de internet.

O Início do admin mostra "N produtos para comprar agora". Em Endereços › Onde fica aparece "Acaba em ~N meses".

## Indicadores

Escolha o período no topo (7, 30 ou 90 dias).

- **Quatro números em destaque:** pedidos separados (e quantos por dia), tempo médio por pedido, **contagens certas** (% que bateu com o Bling: verde a partir de 95%, amarelo de 80% a 95%, vermelho abaixo) e **endereços ocupados** (com quantos produtos estão sem endereço, pela mesma regra da lista Endereços › Sem endereço).
- **Uso do WMS:** mostra se os pedidos estão passando pela separação do WMS.
  - **No alto:** o % dos pedidos que passaram pelo WMS, em frase ("7 de cada 10 pedidos. O ideal é 100%"). A cor é verde a partir de 90%, amarela de 70% a 90% e vermelha abaixo. A faixa logo embaixo mostra a mesma divisão em cores.
  - **Três quadros:** **Separados pelo WMS** (verde: pegos na prateleira e conferidos aqui), **Saíram por fora** (vermelho: conferidos direto no Bling, sem separar aqui) e **Ainda na lista** (cinza: esperando separação; não entram no %).
  - **Pedidos por dia:** uma barra por dia, pelo dia em que o pedido entrou na separação, com as mesmas três cores. O gráfico começa no primeiro dia com pedido; o aviso embaixo diz desde quando conta (o histórico começa em 26/11/2026: antes o WMS apagava os pedidos que saíam da lista).
  - **Por transportadora:** o % de cada uma (Correios, Azul, Shopee, Mercado Livre…) em destaque, com a barra e os números embaixo (pelo WMS, por fora, na lista).
  - **Últimos que saíram por fora:** número, cliente, transportadora e quando saiu. Pedido cancelado não conta.
- **Confirmados sem endereço:** itens que a pessoa confirmou à mão na separação porque o produto não tinha endereço, e quais produtos foram. Guardar esses produtos numa prateleira deixa a separação mais rápida.
- **Pedidos separados por dia:** barras com a linha da média; passe o mouse (ou toque) numa barra para ver o dia e o número. A barra de hoje fica mais forte.
- **A média por dia conta só dias de trabalho:** domingos e feriados nacionais (Ano Novo, Carnaval, Sexta-feira Santa, Tiradentes, Dia do Trabalho, Corpus Christi, Independência, N. Sra. Aparecida, Finados, Proclamação da República, Consciência Negra e Natal) e os de Cianorte (Padroeira em 13/05 e aniversário da cidade em 26/07) ficam fora. O 19/12 do Paraná não é feriado (Lei 18.384/2014) e conta. O WMS calcula esses feriados sozinho, todo ano. No gráfico, esses dias aparecem listrados e mais claros.
- **Separação por pessoa:** pedidos (barra), unidades e tempo médio de cada um.
- **Curva ABC:** o que mais sai, com a classe, o endereço e o aviso "longe" quando um produto A está depois da P2 ou acima do nível 2. Toque para ver os detalhes.
- **Saídas sem nota** por motivo (e as entradas do período), **contagens que não bateram** e **movimento nos endereços**.
