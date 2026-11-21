# Aba Produtos (21/11/2026)

## Por quê
Consultar no WMS quanto tem de cada produto, como na lista de produtos do Bling, e corrigir a quantidade quando o físico não bate. A correção passa por aprovação. Pedido do Eduardo, que aprovou o desenho na conversa.

## Caminho
Uma lista nova que lê o saldo do Bling na hora.

Ficaram de fora:
- igualar as quantidades das prateleiras ao Bling: o Eduardo preferiu uma lista simples;
- criar um estoque próprio no WMS: quebraria a regra de que o Bling é o estoque oficial.

## Como funciona
- **Menu › Produtos**, para todos os usuários.
  - Mostra os produtos ativos (situação diferente de I e E), ligados ou desligados.
  - Cada linha tem nome, SKU, a quantidade do Bling (saldo físico total) e o endereço principal, se houver.
  - Busca por nome ou SKU. Filtros: Todos os produtos do Bling ou só os ativos no WMS (ligados em Administração › Produtos, guardado no aparelho) e Todos, Com estoque ou Zerados.
  - Botão "Atualizar" lê o saldo de novo.
- **Kit virtual (caixa de película):** a quantidade é o que dá para montar com os componentes, a menor divisão inteira. Fica marcado como kit.
- **Filme:** mostra também quantas caixas dá (escolha do desenvolvedor, porque a empresa fala em caixas).
- **Detalhe ao tocar:**
  - quantidade, endereços e "acaba em" (do Comprar);
  - **Corrigir quantidade**: a pessoa informa quanto tem de verdade e, se quiser, uma observação.
- **Para onde vai a correção:** a mesma contagem da Contagem do dia (`registrarContagem`), que vai para **Aprovações**.
  - Na aprovação, o admin lança só a diferença no Bling (regra 5).
  - O saldo do Bling é lido de novo na hora de registrar.
  - A observação diz que veio da aba Produtos.
  - Kit não tem correção: corrige-se o componente.

## Fora do escopo
- Mexer nas quantidades das prateleiras.
- Editar o cadastro (nome, preço, SKU).
- Entrada e saída por essa tela, que já existem em Entrada e saldo e em Saída rápida.
