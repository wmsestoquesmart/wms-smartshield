# Recebimento (chegada de mercadoria)

Para conferir o que chegou do fornecedor contra a nota fiscal dele, guardar nas prateleiras e dar entrada no Bling.

## 1. Abrir a nota

Em **Recebimento**, escolha o **arquivo XML da NF-e** do fornecedor.

## 2. Ligar cada item da nota a um produto

O WMS tenta sozinho, nesta ordem:

1. pelo que já aprendeu antes (mesmo fornecedor + mesmo código do item);
2. pelo código de barras da nota;
3. pelo SKU.

Se não achar, escolha o produto e quantas **unidades** vêm em cada unidade da nota (ex.: 1 caixa da nota = 50 filmes). O WMS **lembra** para a próxima nota desse fornecedor. Item que não é estoque (frete, por exemplo) pode ser marcado para **ignorar**.

## 3. Conferir

Cada bipe soma 1 (ou use − e +). A tela mostra **falta** e **sobra** em cada item.

## 4. Guardar

O WMS sugere o **endereço principal** do produto; sem endereço, a prateleira vazia mais perto no caminho. A quantidade guardada soma na quantidade daquele endereço. Caixa de película sem endereço próprio vai para o endereço do filme, contada em filmes.

## 5. Dar entrada no Bling (admin)

- Entra a quantidade **contada**, não a da nota.
- Motivo "Compra / chegada de fornecedor", com número da NF, fornecedor e a diferença na observação. Valor zerado.
- Depois que um item foi lançado, o recebimento não pode mais ser apagado.
