# Comprar e Indicadores (admin)

## Comprar

Mostra o que precisa ser comprado, lembrando que o fornecedor está na China e a mercadoria demora a chegar.

**De onde vêm os números**

O WMS lê os pedidos de venda do Bling: 12 meses na primeira vez e, depois, a cada 6 horas, os últimos 15 dias para pegar cancelamentos (se a busca ficar parada, ela volta até onde tinha chegado). Pedido cancelado não conta. Caixa de película conta como filmes.

A saída por dia é a maior entre três médias: a dos últimos 90 dias, a de 12 meses e a do mesmo período do ano passado até a compra chegar (esta só quando há 12 meses completos de histórico).

A caminho são os pedidos de compra em aberto ou em andamento no Bling. Precisa do escopo "Pedidos de Compra" no app do Bling; sem ele, a caminho fica 0 e a tela avisa.

**De quando são os números** (03/12/2026): o saldo, o que está a caminho e o ritmo vêm do cálculo automático (a cada 30 min), não da hora em que a tela abre. No alto do Comprar aparece "Saldos e ritmo lidos do Bling em 03/12 14:30", em amarelo quando passou de 3 horas; **Atualizar agora** lê tudo de novo no Bling (demora um pouco).

**De onde veio o ritmo**: cada produto mostra as três médias por dia (90 dias, 12 meses e ano passado, esta só com 12 meses de histórico), com a usada em negrito, e diz qual foi ("ritmo pela média do mesmo período do ano passado"). Assim dá para ver se a sugestão está puxada por um pico antigo ou por uma venda grande fora do normal. No computador, as médias ficam embaixo do nome; no celular, no fim do card.

**Prazos**: prazo de chegada 180 dias, folga 45 dias, intervalo entre compras 90 dias. O admin muda na engrenagem **Ajustes** no título do Comprar, onde também fica "Recalcular agora".

**Cores**

Dias que dura = (saldo + a caminho) ÷ saída por dia.

- Vermelho, comprar agora: dura menos que prazo + folga.
- Amarelo, em breve: dura menos que prazo + folga + 30 dias.
- Verde: o resto.
- **Saldo não lido** (03/12/2026): se o Bling não devolveu o saldo de um produto no cálculo, ele não vira "comprar agora": aparece sem conta ("Saldo não lido no Bling: toque em Atualizar agora"), sem quantidade sugerida, num filtro à parte ("Saldo não lido"), e fica fora do Copiar, do Excel e do "Marcar vermelhos e amarelos" até atualizar.

Pedir até = hoje + (dias que dura − prazo − folga).

**Sugestão de compra** = saída por dia × (prazo + folga + intervalo) − saldo − a caminho (nunca negativa).

**Filme em caixas**: o filme aparece em caixas (43 filmes = 0,86 caixa de 50), pela maior caixa de película dele. A sugestão é arredondada para caixas inteiras.

**No computador (tela larga)** a tela vira uma lista, um produto por linha:

- No alto ficam quatro números: **Comprar agora**, **Em breve**, **Em dia** e **A caminho**. Clicar num deles mostra só aqueles produtos; clicar de novo volta a mostrar todos.
- Cada linha tem a barra de quanto o estoque dura no ritmo de saída, de hoje até uns 14 meses. A parte cheia é o estoque e a listrada é o que já está a caminho. O traço é o limite para pedir (prazo de entrega + folga, 7,5 meses no padrão), e a faixa amarela logo depois é o "em breve". Barra que não passa do traço é comprar agora.
- À direita aparecem **Pedir até** (ou "Pedir já") e quanto comprar (filme em caixas, com os filmes embaixo).
- Clicar na linha marca o produto, como a caixinha do celular. Parar o mouse em cima mostra a explicação ("Acaba em ~5 meses; a compra leva...").

No celular continuam os cards, com a situação do estoque e os próximos pedidos um embaixo do outro. Nos dois, o filme aparece com o nome da caixa.

**Marcar o que vai pedir agora**: toque no produto para marcar (a caixinha fica laranja) e toque de novo para desmarcar. "Marcar vermelhos e amarelos" marca os sugeridos de uma vez; "Desmarcar" limpa. A marcação fica guardada no aparelho, e o filtro tem "Só os marcados".

**Copiar** gera SKU + quantidade só dos marcados. Sem nada marcado, copia os vermelhos e amarelos, como antes (filme sai com o SKU da caixa). Produto marcado sem quantidade sugerida sai com "___" para preencher.

**Baixar Excel** gera uma planilha (.xlsx) com a mesma lista do Copiar (os marcados ou, sem marcados, os vermelhos e amarelos) e só duas colunas: **Produto** e **Quantidade (unidades)** (filme em filmes; outro produto em unidades; até 03/12/2026 a coluna se chamava "Quantidade de filmes" mesmo para espátula ou estufa). No computador o arquivo vai para Downloads; no app do celular ele abre direto, e dali dá para compartilhar. Precisa de internet.

O Início do admin mostra "N produtos para comprar agora". Em Endereços › Prateleiras aparece "Acaba em ~N meses".

## Indicadores

Escolha o período no botão **Filtros** do topo, igual ao das outras telas: toque e escolha Hoje ou os últimos 7, 30 ou 90 dias, e o botão passa a mostrar o período. Para um período seu, toque em **Escolher os dias…**: abre um calendário do mês, com as setas para trocar de mês. Toque no primeiro dia e depois no último (os dois contam; se tocar primeiro no último, o WMS inverte; para um dia só, toque duas vezes nele). Dá para escolher até 1 ano e os dias depois de hoje ficam apagados. Em cima do calendário aparece o resumo ("De 23/11 a 02/12 · 10 dias"). Escolher os dias desmarca os períodos prontos, e escolher um período pronto fecha o calendário e limpa a faixa. Embaixo aparecem as datas que entram (ex.: "28/10 a 26/11") e quantos dias de trabalho isso dá. Se a separação pelo WMS começou no meio do período, a tela diz desde quando conta.

Todos os blocos seguem a mesma ordem: primeiro a resposta em frase, com o número em destaque; depois os números explicados; por último a lista ou o gráfico, com a legenda das cores junto do título. As cores sempre querem dizer a mesma coisa: verde bom, amarelo atenção, vermelho ruim, cinza neutro. Quando é um %, é verde a partir de 90%, amarelo de 70% a 90% e vermelho abaixo.

- **Quatro números no alto**, cada um com o que conta escrito embaixo:
  - Pedidos separados: conta no dia em que a separação terminou, com a média por dia de trabalho e quantos itens de pedido foram pegos.
  - Tempo por pedido, em média: de abrir o pedido até pegar o último item. A espera e a conferência na bancada estão no bloco Prazo. No lote, cada pedido conta o tempo da viagem toda. Pedido parado mais de 4 horas fica fora da média.
  - % das contagens que bateram com o Bling (verde/amarelo/vermelho pelos limites 90/70).
  - Produtos sem endereço, pela mesma regra da lista Endereços › Sem endereço (sem contar os que estão sem estoque no Bling, 03/12/2026): verde quando é 0, amarelo até 10, vermelho acima. Tocar abre a lista Sem endereço. Embaixo, quantas prateleiras têm produto.
- **Uso do WMS**: mostra se os pedidos estão passando pela separação do WMS.
  - No alto, o % dos pedidos que passaram pelo WMS, em frase ("7 de cada 10 pedidos. O ideal é 100%"). A faixa logo embaixo mostra a mesma divisão em cores.
  - Três quadros: Separados pelo WMS (verde: pegos na prateleira e conferidos aqui), Saíram por fora (vermelho: conferidos direto no Bling, sem separar aqui) e Ainda na lista (cinza: esperando separação; não entram no %).
  - Pedidos por dia: uma barra por dia, pelo dia em que o pedido **entrou** na separação, com as mesmas três cores. O gráfico começa no primeiro dia com pedido, e o aviso embaixo diz desde quando conta (o histórico começa em 26/11/2026: antes o WMS apagava os pedidos que saíam da lista).
  - Por transportadora: o % de cada uma (Correios, Azul, Shopee, Mercado Livre…) em destaque, com a barra e os números embaixo (pelo WMS, por fora, na lista).
  - Últimos que saíram por fora: número, cliente, transportadora e quando saiu. Pedido cancelado não conta.
- **Prazo** (03/12/2026): se os pedidos saem a tempo. Conta pelo dia em que o pedido entrou na separação, em **horas de expediente** (segunda a sexta 8h–19h, sábado 8h–13h; domingo não conta), como o aviso de pedido atrasado, com o mesmo limite (padrão 24 h, em Separação › Ajustes).
  - No alto, o % dos pedidos conferidos que saíram no prazo (conferidos na bancada antes do limite), com a cor de bom/atenção/ruim.
  - Três quadros: No prazo (verde), Atrasados (vermelho: conferidos depois do limite, mais os ainda não conferidos que já passaram dele) e Da entrada à conferência (tempo médio, dividido em "até ficar separado" e "até ser conferido").
  - Por dia: a barra de cada dia é o volume de pedidos que entraram, na cor da marca para os que saíram no prazo, vermelha para os atrasados e cinza para os que ainda estão no prazo sem conferir.
  - Por transportadora: o % no prazo de cada uma, quantos pedidos, quantos atrasados e o tempo médio até conferir.
  - Os que mais demoraram: os 10 pedidos com mais horas, com o cliente, a transportadora e em que etapa está.
  - Pedido que saiu por fora no Bling (sem passar pelo WMS) não entra.
- **Pedidos separados por dia**: a frase mostra a média de pedidos por dia de trabalho. O gráfico conta pelo dia em que a separação **terminou**, no horário de Brasília; por isso o número pode ser diferente do Uso do WMS, que conta pelo dia em que o pedido entrou. As barras são cinza, porque o número é neutro, nem bom nem ruim. A legenda explica: pedidos do dia, linha tracejada da média (com o valor), domingo ou feriado (listrado, barra clara) e hoje (mais escura, porque o dia ainda não acabou). Hoje não entra na média, senão puxaria a média para baixo de manhã; os pedidos de hoje aparecem na frase como "até agora". O período vai da 00:00 do primeiro dia até agora, em dias inteiros de Brasília. Só quando a separação pelo WMS começou dentro do período o gráfico começa no primeiro dia com pedido separado (no mínimo 7 dias na tela) e aparece "Começou em…"; um domingo ou dia sem pedido no começo do período não corta nada. No alto, "maior dia" traz o número e a data.
- **A média por dia conta só dias de trabalho**: ficam fora os domingos, os feriados nacionais (Ano Novo, Carnaval, Sexta-feira Santa, Tiradentes, Dia do Trabalho, Corpus Christi, Independência, N. Sra. Aparecida, Finados, Proclamação da República, Consciência Negra e Natal) e os de Cianorte (Padroeira em 13/05 e aniversário da cidade em 26/07). O 19/12 do Paraná não é feriado (Lei 18.384/2014) e conta. O WMS calcula esses feriados sozinho, todo ano. Os pedidos desses dias continuam no total.
- **Separação por pessoa**: a frase diz quanto do total fez a pessoa que mais separou ("65% dos pedidos foram separados por Eduardo") e se a separação depende de uma pessoa só (70% ou mais) ou está bem dividida. Cada pessoa tem o % dos pedidos do período (a barra é esse mesmo %), quantos pedidos, quantos itens pegou e o tempo médio por pedido. A mais rápida ganha a etiqueta verde "mais rápido". Pedido sem o nome de quem separou (de antes do login por pessoa) aparece no fim como "Sem nome", com um "?" no lugar da letra, e não conta como pessoa na frase nem no "mais rápido". Se for a maior parte, a frase diz "N% dos pedidos estão sem o nome de quem separou".
- **Itens pegos sem prateleira** (antes "Confirmados sem endereço"): o % dos itens separados que saíram de uma prateleira (bipando a etiqueta). Três quadros: itens pegos sem prateleira (confirmados em "Não está em prateleira"), pedidos com esse caso e quantos produtos continuam sem prateleira. Na lista, cada produto diz se já foi guardado depois (verde, com o endereço) ou se ainda falta guardar (vermelho); o número à direita (×) é quantas vezes ele foi pego sem prateleira. Tocar num produto que falta guardar abre Endereços › Sem endereço já com a busca; "Guardar os que faltam" abre a lista toda.
- **Saídas sem nota**: a frase diz quantas unidades saíram sem nota fiscal e quanto disso foi perda ou quebra (e o valor em R$, para quem vê saldo). As saídas ficam em três grupos, cada um com sua cor:
  - Brinde de pedido (cinza, normal): brinde dado na conferência e enviado junto com o pedido;
  - Uso, demonstração e outros (amarelo, atenção): saída rápida por uso interno, demonstração, brinde avulso (sem pedido) ou outro motivo;
  - Perda / quebra (vermelho): produto que estragou, quebrou ou sumiu.

  Na lista por motivo, o % e a barra são a parte de cada motivo no total. Só conta o que já foi baixado no Bling; saída esperando aprovação ou com erro fica de fora. Caixa de película conta 1 por caixa e filme avulso, 1 por filme. Embaixo, Entradas no período mostra as unidades que entraram (recebimento de fornecedor, devolução e entrada rápida). Acerto de saldo não entra.
- **Trabalho nas prateleiras** (antes "Movimento nos endereços"): quantas vezes um produto foi guardado, quantas baixas a separação fez nas prateleiras (cada baixa conta uma vez; o detalhe diz quantas delas zeraram a prateleira), quantos acertos (quantidade, posição A/B, endereço principal) e quantos produtos alguém tirou à mão (cinza: mudar de lugar é normal). O que o sistema tirou sozinho (saldo zerado no Bling, ou "guardar" desfeito porque a linha da separação não foi confirmada) aparece à parte, no texto. No alto do cartão fica o total de mudanças. Criar e excluir endereços (montar o mapa) vai numa nota, fora dos números. Cada número é uma mudança registrada no histórico da prateleira, não a soma das unidades. A lista de cada mudança, com quem fez, fica em Endereços › **O que mudou**.
- **Curva ABC**: a frase diz quantos produtos são A e quanto eles fazem, de verdade, do que sai da prateleira ("3 produtos fazem 75%… Eles devem ficar perto da bancada"; A = os que mais saem até somar cerca de 80%). A faixa mostra o volume de A, B e C. Três quadros mostram onde estão todos os produtos A, mesmo os que não cabem na lista: perto da bancada, longe (amarelo) e sem endereço (vermelho). Na lista, cada produto tem a quantidade separada na unidade certa (cx para caixa de película, un para o resto), o % do total, o endereço (bolinha verde perto, amarela longe, vermelha sem endereço) e em quantos pedidos saiu. "Ver mais" diz quantos faltam; "Ver menos" volta. Toque num produto para ver os detalhes (com quantos metros ele está da bancada).
  - **Perto ou longe** (04/12/2026): é a distância andando da bancada (entrada da Rua 3) até a prateleira, a mesma conta da rota da separação (passar de uma rua para a outra pelo corredor da frente e entrar na rua até a profundidade). "Perto" = estar entre os lugares mais perto da bancada onde todos os produtos A caberiam: com 12 produtos A, são os 12 lugares mais perto (o quadro diz "até N m andando da bancada"). Antes era "até a P2, nível 1 ou 2", em qualquer rua, sem olhar onde fica a bancada.
  - **Trocar de lugar** (04/12/2026): aparece quando há produto A longe. Mostra até 10, dos que mais saem para os que menos saem, com o lugar de agora e a distância, e o lugar livre mais perto da bancada sugerido para cada um (um diferente para cada produto). Só é sugerido lugar que já conta como "perto": um lugar só um pouco mais perto deixaria o produto longe do mesmo jeito. Quando não há lugar livre perto, aparece "sem lugar livre perto da bancada". Para mudar, vá em Endereços › Prateleiras: tire o produto do lugar de agora e guarde no novo.
  - **De onde vêm os números** (03/12/2026): das vendas do Bling já guardadas para o Comprar (todos os pedidos do período, inclusive os que saíram por fora do WMS; cancelado não conta; kit vira as peças e o filme aparece pela caixa dele, em caixas), quando esse histórico cobre o período inteiro. Senão (ex.: logo depois de instalar, enquanto os 12 meses ainda carregam), conta só o que foi separado pelo WMS, e o texto embaixo da curva avisa qual das duas foi usada.
- **Contagens**: o % das contagens que bateram com o Bling, em frase, com três quadros: bateram (verde), faltou produto (vermelho: contou menos que o Bling) e sobrou produto (amarelo: contou mais; sobra também é erro de estoque). A lista "Produtos com diferença" diz por extenso se é falta ou sobra e quanto (filme em caixas, ex.: "falta 0,86 cx (43 filmes)"), quantas vezes o produto errou em quantas contagens ("errou 1 de 2 contagens"; contado uma vez só: "contado 1 vez, não bateu") e quantas estão esperando aprovação ("Abrir Aprovações"). Contagem mandada para recontar não entra, e a que foi trocada por uma recontagem também não (antes ela entrava em dobro).
