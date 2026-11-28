# Endereços

O WMS guarda **onde** cada produto fica e, se informado, **quanto tem** em cada lugar. Essa quantidade é auxiliar: o saldo oficial continua no Bling.

## Como se lê um endereço

`R1-LA-P2-3` = **Rua 1**, **Lado A** (LA = esquerda, LB = direita), **Profundidade 2** (prateleira, contando da frente para o fundo), **Nível 3** (altura, de 1 a 3).

O WMS também entende `r1 la p2 3`, `R1LAP23` e `R1.LA.P2.3`.

**Dois produtos na mesma prateleira:** cada um fica numa posição, **A** ou **B**, e o código ganha a letra no fim: `R3-LA-P2-2A`. A é a metade mais perto da P1 (de frente para a prateleira, no LA a A fica à esquerda; no LB, à direita).

## Abas

- **Mapa** (abre primeiro, refeito em 27/11/2026): a **planta do armazém vista de cima**, leve em qualquer celular. Cada rua é um corredor com o lado **LA** à esquerda e o **LB** à direita; cada bloco é uma prateleira (o número é a P), com a **P1 embaixo, perto da entrada** e das bancadas B1 e B2. A cor diz a ocupação: **laranja cheio** = todos os níveis com produto, **laranja claro** = alguns, **branco** = vazia. Em cima, "N de M lugares com produto".
  - **Tocar numa prateleira** abre o painel (no celular embaixo da planta, no computador ao lado) com a prateleira **de frente**: os níveis empilhados (o mais alto em cima), cada um com o produto e a quantidade, e as metades **A** e **B** no lado em que se vê. Tocar num nível abre ele em **Prateleiras** para guardar, tirar ou mudar a quantidade. O **X** fecha.
  - **Achar produto ou endereço:** bipe ou digite. Produto: as prateleiras dele ficam com **borda azul** e o painel lista onde fica (tocar abre a prateleira). Endereço: abre a prateleira com o nível destacado.
  - **Ver em 3D** abre o mapa 3D de antes (girar, aproximar, tela cheia); **Voltar para a planta** fecha.
  - **Criar endereços** e **Liberar endereços sem estoque** saíram do Mapa: ficam na engrenagem **Ajustes** ao lado do título Endereços (administrador, ou operador com a permissão *Criar endereços* ou *Excluir endereços e imprimir etiquetas*; cada um vê só a parte dele).
- **Prateleiras** (antes "Onde fica / Guardar", 27/11/2026): começa com um campo grande **"Bipe a etiqueta ou o produto"** e, embaixo, os **abertos há pouco** neste celular (toque para voltar a eles; "Limpar" apaga a lista).
  - **Bipou uma etiqueta:** a prateleira aparece **desenhada como você vê de frente**: inteira, ou as metades **A** e **B** cada uma no seu lado (no lado esquerdo da rua a A fica à esquerda; no direito, à direita). Cada produto mostra a quantidade e se é principal ou reserva. Toque num produto para mudar a **quantidade**, o **lugar** (Inteira, A ou B) ou **tirar desta prateleira**. Metade livre mostra **Livre · guardar aqui**: tocar já escolhe aquela metade e vai para o campo de bipar.
  - **Guardar produto aqui:** bipe o produto (ou busque pelo nome). Dá para marcar como endereço **principal** e escolher em que parte (bipar a etiqueta `…2A`/`…2B` já escolhe sozinho). Depois de guardar, a tela já pede a quantidade.
  - Embaixo: **Histórico**, **Imprimir etiqueta** e, com a prateleira vazia, **Excluir endereço** (pede confirmação).
  - **Bipou um produto:** mostra **onde fica** (cada prateleira com principal/reserva e quantidade; tocar abre a prateleira), **tornar principal**, **tirar** e **Guardar em mais uma prateleira**. Produto sem endereço já abre o formulário de guardar.
- **Sem endereço:** os produtos que a separação procura numa prateleira e que ainda não têm lugar, com o contador **"faltam N"**. Entram os produtos ligados com SKU e também o **filme** de uma caixa ligada (mesmo desligado, aparece com o nome da caixa) e o componente de um kit ligado ("componente de KIT-…"). **Não** entram a caixa de película (é pega no endereço do filme; se a caixa tiver endereço próprio, o filme sai da lista), os outros kits (são pegos nos componentes), as cópias de anúncio da Shopee nem produto sem SKU. O número do Início e dos Indicadores é o mesmo desta lista.
  - Cada produto é uma linha com a **prateleira livre mais perto no caminho** em destaque (uma diferente para cada um). Leve o produto até ela e toque em **Já guardei**: a linha sai da lista na hora e o contador "faltam N" diminui. Guardou em outro lugar? Toque em **usar outra**. Se não há prateleira vazia, a linha avisa e o botão **Escolher prateleira** abre a prateleira em Prateleiras.
- **Etiquetas** (admin, refeita em 27/11/2026): escolha a rua no alto; cada lado (LA e LB) aparece como a estante vista de frente, com as **prateleiras em colunas** (P1, P2…) e os **níveis em linhas** (o mais alto em cima). Toque num quadradinho para marcar aquele lugar (bolinha = tem produto; listrado = lugar que não existe). Atalhos: tocar em **P2** marca a prateleira inteira (todos os níveis), **Marcar o lado**, **Marcar a rua toda** e **Só as com produto**. A marcação vale entre ruas (o número laranja na rua diz quantos lugares estão marcados nela). A barra fixa embaixo mostra quantas etiquetas e lugares vão sair e o botão **Imprimir N folhas**; a prévia da primeira folha fica abaixo (no computador, ao lado). "Etiquetas A e B em todos os lugares" continua ligado por padrão. A etiqueta é do **lugar**: leva só o endereço (código de barras, rua, lado, prateleira, nível e a metade A/B), **nunca o nome do produto**, porque o produto pode mudar e a etiqueta fica na viga (27/11/2026).

## Principal e reserva

- Cada produto tem um endereço **principal** (onde se pega no dia a dia) e pode ter outros de **reserva**.
- O primeiro endereço vira o principal. Quando o principal é tirado, o próximo no caminho assume.

## Regras

- Só o admin **cria e exclui** endereços, e só dá para excluir endereço **vazio**.
- Qualquer usuário guarda e tira produtos.
- A separação desconta a quantidade do endereço; chegou a 0, o produto sai dele.
- Produto com saldo **zero no Bling** sai de todos os endereços (caixa de película: pelo saldo dos filmes). Isso roda ao atualizar a separação e no botão de Endereços › Ajustes.
- Tudo fica no **histórico do endereço**: guardar, tirar, quantidade, posição, principal, separação (com o pedido), saldo zerado, criar e excluir.

## Etiquetas

- Tamanho 100 × 21,4 mm, 7 por folha de 100 × 150 mm (impressora térmica), código de barras com o código do endereço.
- A seta aponta para cima: a etiqueta vai na **viga da frente, abaixo dos produtos**.
- Por padrão saem as etiquetas A e B de todas as localizações.
