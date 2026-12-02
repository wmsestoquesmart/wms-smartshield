# Endereços

O WMS guarda onde cada produto fica e, se informado, quanto tem em cada lugar. Essa quantidade é auxiliar: o saldo oficial continua no Bling.

## Como se lê um endereço

`R1-LA-P2-3` = Rua 1, Lado A (LA = esquerda, LB = direita), Profundidade 2 (prateleira, contando da frente para o fundo), Nível 3 (altura, de 1 a 3).

O WMS também entende `r1 la p2 3`, `R1LAP23` e `R1.LA.P2.3`.

Quando há dois produtos na mesma prateleira, cada um fica numa posição, A ou B, e o código ganha a letra no fim: `R3-LA-P2-2A`. A é a metade mais perto da P1: de frente para a prateleira, no LA a A fica à esquerda; no LB, à direita.

**Mais de dois produtos no mesmo nível** (01/12/2026): o admin (ou quem pode criar endereços) abre a prateleira em Prateleiras e escolhe em **Posições nesta prateleira** de 2 a 8 (A a H). Ex.: a `R3-LB-P1-2` tem 8, uma para cada acessório. Cada posição tem a sua etiqueta (`R3-LB-P1-2A` … `2H`), que vai colada embaixo do produto daquela posição. As posições seguem o caminho: no LA, contando da esquerda; no LB, contando da direita. Na separação, com 2 ou mais produtos no nível, só a etiqueta da posição certa é aceita. Bipar a etiqueta de uma posição ao guardar já põe o produto nela; uma posição é de um produto só (marcar outro nela tira o anterior, que fica "sem posição marcada"). Para voltar a menos posições, tire antes os produtos das posições que vão sumir.

## Abas

- **Mapa** (abre primeiro, refeito em 27/11/2026): a planta do armazém vista de cima, leve em qualquer celular. Cada rua é um corredor com o lado LA à esquerda e o LB à direita. Cada bloco é uma prateleira (o número é a P), com a P1 embaixo, perto da entrada e das bancadas B1 e B2. A cor mostra a ocupação: laranja cheio = todos os níveis com produto, laranja claro = alguns, branco = vazia. Em cima aparece "N de M lugares com produto".
  - Tocar numa prateleira abre o painel (no celular embaixo da planta, no computador ao lado) com a prateleira de frente: os níveis empilhados (o mais alto em cima), cada um com o produto e a quantidade, e as metades A e B do lado em que se vê. Tocar num nível abre ele em Prateleiras para guardar, tirar ou mudar a quantidade. O X fecha.
  - **Achar produto ou endereço:** bipe ou digite. Se for produto, as prateleiras dele ficam com borda azul e o painel lista onde ele fica (tocar abre a prateleira). Se for endereço, abre a prateleira com o nível destacado.
  - **Ver em 3D** abre o mapa 3D de antes (girar, aproximar, tela cheia). **Voltar para a planta** fecha.
  - **Criar endereços** e **Liberar endereços sem estoque** saíram do Mapa e ficam na engrenagem **Ajustes** ao lado do título Endereços (administrador, ou operador com a permissão *Criar endereços* ou *Excluir endereços e imprimir etiquetas*; cada um vê só a parte dele).
- **Prateleiras** (antes "Onde fica / Guardar", 27/11/2026): começa com um campo grande **Bipe a etiqueta ou o produto** e, embaixo, os abertos há pouco neste celular (toque para voltar a eles; **Limpar** apaga a lista).
  - Se você bipou uma etiqueta, abre o painel da prateleira (02/12/2026), separado por tarefa. É o mesmo painel que abre pelo Mapa e pela busca de produto:
    - **No alto:** o código grande, "Rua 1 · lado esquerdo · prateleira 1 · nível 1" e os botões **Histórico**, **Imprimir etiqueta** e, com a prateleira vazia, **Excluir endereço** (pede confirmação).
    - **O que tem aqui:** a prateleira desenhada como você vê de frente: inteira, ou com as metades A e B cada uma no seu lado (no lado esquerdo da rua a A fica à esquerda; no direito, à direita). Cada produto mostra a quantidade e se é principal ou reserva. Numa prateleira com produto (ou com 3 ou mais posições), a metade livre mostra **Livre · guardar aqui**: tocar já escolhe aquela metade, fecha o cartão do produto e vai para o campo de bipar. Vazia, aparece "Prateleira vazia" (com 3 ou mais posições, também o desenho com as posições livres). Com o cartão fechado, a frase em cima do desenho lembra de tocar no produto.
    - **Cartão do produto** (toque num produto; com um produto só ele já vem aberto; o X fecha): "<produto> nesta prateleira" com **Quantidade aqui** (só para achar o produto, o Bling não muda; 0 tira daqui), **Lugar na prateleira** (Inteira, A ou B; com um produto só e a prateleira inteira aparece "Ocupa a prateleira inteira" e **Dividir em A e B**), **Principal** ou **Reserva** com o que isso quer dizer (reserva tem **Tornar principal**) e, separado no fim, **Tirar desta prateleira**.
    - **Guardar um produto aqui:** bipe o produto (ou busque pelo nome). Depois de guardar, a tela já pede a quantidade.
      - **Em que parte** (sempre à vista, acima do campo de bipar, quando a prateleira já tem produto, tem 3 ou mais posições ou a etiqueta bipada tinha a letra): "Vai para a metade A (esquerda)" com **Mudar**. Bipar a etiqueta `…2A`/`…2B` ou tocar em **Livre** já escolhe. Se a prateleira já tem produto e nada foi escolhido, aparece "escolha a parte antes de bipar" com **Escolher a parte**; se bipar assim mesmo, o WMS pergunta a parte (Inteira, A ou B) antes de guardar, para não ficarem dois produtos sem posição. Depois de cada produto guardado, a escolha volta a ficar em aberto.
      - **Mais opções** (fechado): guardar como endereço **principal** (onde a separação pega). Marcado, aparece "principal" ao lado de "Mais opções"; se você fechar, fica fechado.
    - **Ajustes da prateleira** (fechado; só para quem pode criar endereços): **Posições nesta prateleira**. Fechado, mostra quantas posições a prateleira tem.
    - Abrir outra prateleira (pela etiqueta, pela Planta ou pelo 3D) começa do zero: sem parte escolhida (a não ser a que veio na etiqueta ou no 3D), sem principal marcado e com Mais opções e Ajustes fechados.
    - No computador, o painel fica mais largo e em duas colunas: à esquerda o que tem aqui e o cartão do produto; à direita guardar e ajustes.
  - Se você bipou um produto, a tela mostra onde ele fica (cada prateleira com principal/reserva e quantidade; tocar abre a prateleira), **tornar principal**, **tirar** e **Guardar em mais uma prateleira**. Produto sem endereço já abre o formulário de guardar.
- **Sem endereço:** os produtos que a separação procura numa prateleira e que ainda não têm lugar, com o contador "faltam N". Entram os produtos ligados com SKU, o filme de uma caixa ligada (mesmo desligado, aparece com o nome da caixa) e o componente de um kit ligado ("componente de KIT-…"). Não entram a caixa de película (é pega no endereço do filme; se a caixa tiver endereço próprio, o filme sai da lista), os outros kits (são pegos nos componentes), as cópias de anúncio da Shopee nem produto sem SKU. O número do Início e dos Indicadores é o mesmo desta lista.
  - Cada produto é uma linha com a prateleira livre mais perto no caminho em destaque (uma diferente para cada um). Leve o produto até ela e toque em **Já guardei**: a linha sai da lista na hora e o contador "faltam N" diminui. Se guardou em outro lugar, toque em **usar outra**. Se não há prateleira vazia, a linha avisa, e o botão **Escolher prateleira** abre a prateleira em Prateleiras.
- **Etiquetas** (admin, refeita em 27/11/2026): escolha a rua no alto. Cada lado (LA e LB) aparece como a estante vista de frente, com as prateleiras em colunas (P1, P2…) e os níveis em linhas (o mais alto em cima). Toque num quadradinho para marcar aquele lugar (bolinha = tem produto; listrado = lugar que não existe). Atalhos: tocar em P2 marca a prateleira inteira (todos os níveis), **Marcar o lado**, **Marcar a rua toda** e **Só as com produto**. A marcação vale entre ruas (o número laranja na rua diz quantos lugares estão marcados nela). A barra fixa embaixo mostra quantas etiquetas e lugares vão sair e o botão **Imprimir N folhas**; a prévia da primeira folha fica abaixo (no computador, ao lado). "Etiquetas A e B em todos os lugares" continua ligado por padrão. A etiqueta é do lugar: leva só o endereço (código de barras, rua, lado, prateleira, nível e a metade A/B) e nunca o nome do produto, porque o produto pode mudar e a etiqueta fica na viga (27/11/2026).

## Principal e reserva

Cada produto tem um endereço principal (onde se pega no dia a dia) e pode ter outros de reserva. O primeiro endereço vira o principal. Quando o principal é tirado, o próximo no caminho assume.

## Regras

- Só o admin cria e exclui endereços, e só dá para excluir endereço vazio.
- Qualquer usuário guarda e tira produtos.
- A separação desconta a quantidade do endereço; chegou a 0, o produto sai dele.
- Produto com saldo zero no Bling sai de todos os endereços (caixa de película: pelo saldo dos filmes). Isso roda ao atualizar a separação e no botão de Endereços › Ajustes.
- Tudo fica no histórico do endereço: guardar, tirar, quantidade, posição, principal, separação (com o pedido), saldo zerado, criar e excluir.

## Etiquetas

- Tamanho 100 × 21,4 mm, 7 por folha de 100 × 150 mm (impressora térmica), código de barras com o código do endereço.
- A seta aponta para cima: a etiqueta vai na viga da frente, abaixo dos produtos.
- Por padrão saem as etiquetas A e B de todas as localizações.
