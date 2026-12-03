# Recebimento (chegada de mercadoria)

Aqui você confere o que chegou do fornecedor contra a nota fiscal dele, guarda nas prateleiras e dá entrada no Bling.

Quem vê: o administrador e quem tem a tela **Recebimento** ligada em Administração › Usuários (desde 03/12/2026 ela não vem mais ligada para o operador).

## 1. Abrir a nota

Em **Recebimento**, escolha o arquivo XML da NF-e do fornecedor.

## 2. Ligar cada item da nota a um produto

O WMS tenta sozinho, nesta ordem:

1. pelo que já aprendeu antes (mesmo fornecedor + mesmo código do item);
2. pelo código de barras da nota;
3. pelo SKU.

Se não achar, escolha o produto e quantas unidades vêm em cada unidade da nota (ex.: 1 caixa da nota = 50 filmes). O WMS lembra disso na próxima nota desse fornecedor. Item que não é estoque, como frete, pode ser marcado para ignorar.

## 3. Conferir

Cada bipe soma 1 (ou use − e +). A tela mostra falta e sobra em cada item. Bipe certo faz um bip curto; código que não é de nenhum item da nota toca o som de erro e deixa um aviso vermelho até tocar nele ou até o próximo bipe certo. Quando a entrada no Bling termina, toca o som de "pronto".

## 4. Guardar

O WMS sugere o endereço principal do produto. Se ele não tem endereço, sugere a prateleira vazia mais perto no caminho. A quantidade guardada soma na quantidade daquele endereço. Caixa de película sem endereço próprio vai para o endereço do filme, contada em filmes. Prateleira que já tem outro produto: o WMS pergunta em que posição vai guardar (só as livres); cheia, recusa na hora (03/12/2026).

## 5. Dar entrada no Bling (admin)

Antes de lançar, a tela lembra: **se a nota já foi lançada no Bling como nota de entrada (com estoque), não dê entrada aqui**, senão o estoque fica em dobro. Confira no Bling e só então toque em "Não foi lançada: dar entrada".

Entra a quantidade **contada**, não a da nota. O motivo é "Compra / chegada de fornecedor", com o número da NF, o fornecedor e a diferença na observação, e o valor vai zerado.

Enquanto lança, aparece no meio da tela um aviso com uma rodinha ("Dando entrada no Bling dos produtos da NF 123… Não feche esta tela"). Nota grande vai em partes, e o aviso mostra a parte ("parte 2"). Se passar de 10 segundos, ele avisa que está demorando mais que o normal. Não feche a tela. Se der erro, o aviso some e aparece a mensagem: confira no Bling antes de tentar de novo (tentar de novo não lança em dobro).

Depois que um item foi lançado, o recebimento não pode mais ser apagado.
