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

Se não achar, escolha o produto (bipe, digite, ou toque na câmera ao lado do campo para ler o código) e quantas unidades vêm em cada unidade da nota (ex.: 1 caixa da nota = 50 filmes). O WMS lembra disso na próxima nota desse fornecedor. Item que não é estoque, como frete, pode ser marcado para ignorar.

## 3. Conferir

Cada bipe soma 1 (ou use − e +). A tela mostra falta e sobra em cada item. Bipe certo faz um bip curto; código que não é de nenhum item da nota toca o som de erro e deixa um aviso vermelho até tocar nele ou até o próximo bipe certo. Quando a entrada no Bling termina, toca o som de "pronto".

## 4. Guardar

O WMS sugere o endereço principal do produto. Se ele não tem endereço, sugere a prateleira vazia mais perto no caminho. Produto que saiu da prateleira porque o saldo zerou no Bling volta para o lugar de antes, se ele ainda estiver vazio ("onde ficava antes de zerar no Bling", 03/12/2026).

Na janela "Guardar", **bipe a etiqueta da prateleira onde você guardou** (pelo leitor, pela câmera ao lado do campo ou digitando o endereço). Sem etiqueta, o "Guardar" não fecha a janela: pede o bipe. Se guardou exatamente na sugestão, toque no botão **"Guardei em R1-LA-P2-3"** (com o endereço sugerido). Desde 03/12/2026 a sugestão não é mais gravada sozinha quando o campo fica vazio, porque se o produto foi para outro lugar a separação mandava buscar no lugar errado. A quantidade guardada soma na quantidade daquele endereço. Caixa de película sem endereço próprio vai para o endereço do filme, contada em filmes. Prateleira que já tem outro produto: o WMS pergunta em que posição vai guardar (só as livres); cheia, recusa na hora (03/12/2026).

## 5. Dar entrada no Bling (admin)

Antes de lançar, a tela pergunta: **"O Bling já deu entrada no estoque por esta nota?"** Se a nota já foi lançada no Bling como nota de entrada (com estoque), não dê entrada aqui, senão o estoque fica em dobro. Confira no Bling e escolha:

- **"Não: dar entrada agora"**: lança no Bling (como explicado abaixo).
- **"Sim, já entrou no Bling: só conferi e guardei"** (04/12/2026): a tela pede mais uma confirmação e fecha a nota **sem lançar nada no Bling** e sem movimento de estoque. A nota aparece na lista como **"Só conferida"**, com quem fechou e quando. Guardar nas prateleiras continua funcionando nessa nota (o que faltou guardar pode ser guardado depois); contar não.
- Descobriu depois que a nota **não** tinha entrado no Bling? Na nota "Só conferida", o admin tem o botão **"A nota não entrou no Bling: dar entrada"**. Para lançar, ele precisa marcar "Conferi no Bling: esta nota não deu entrada no estoque" e digitar **LANCAR**. A nota guarda esse histórico (fechada sem lançar por…, reaberta para lançar por…).

Entra a quantidade **contada**, não a da nota. O motivo é "Compra / chegada de fornecedor", com o número da NF, o fornecedor e a diferença na observação, e o valor vai zerado.

Enquanto lança, aparece no meio da tela um aviso com uma rodinha ("Dando entrada no Bling dos produtos da NF 123… Não feche esta tela"). Nota grande vai em partes, e o aviso mostra a parte ("parte 2"). Se passar de 10 segundos, ele avisa que está demorando mais que o normal. Não feche a tela. Se der erro, o aviso some e aparece a mensagem: confira no Bling antes de tentar de novo (tentar de novo não lança em dobro).

### Chegou só uma parte (entrega parcial)

Se algum item veio com menos do que a nota (ou ainda não veio), ao dar entrada a tela pergunta o que fazer com a nota:

- **Deixar a nota aberta** (já vem marcado): entra no Bling o que chegou e a nota continua na lista como **"Falta chegar N itens"**. Quando o resto chegar, abra a nota ("Chegou o resto: continuar"), bipe o que chegou e dê entrada de novo: **entra só o que foi contado a mais**, o que já tinha entrado não entra de novo. Quando tudo chegou, a nota fecha sozinha.
- **Fechar a nota com falta**: o resto não vem. A nota fecha com a falta registrada e não dá mais para contar nela.

Nota aberta que já teve entrada parcial e o resto não vai chegar: toque em **"O resto não vem: fechar a nota com falta"** (nada é lançado no Bling).

O que já entrou no Bling não pode ser "descontado": a contagem do item não fica menor que isso, e o item não pode trocar de produto.

Enquanto um item está entrando no Bling, a contagem dele não muda: o − e +, o campo e o bipe avisam "Esse item está entrando no Bling agora" (03/12/2026). Assim o Bling nunca recebe mais (ou menos) do que foi contado.

### Entrada interrompida (03/12/2026)

Se a conexão (ou o servidor) cair no meio da entrada de um item, o WMS não sabe se o Bling recebeu. Depois de 5 minutos o item mostra em vermelho **"Entrada interrompida: confira no Bling"**, com a quantidade que estava indo. O WMS **nunca lança de novo sozinho**. O admin abre no Bling o histórico de estoque do produto e toca:

- **Entrou no Bling**: o WMS só registra que entrou (nada é lançado de novo). Se era tudo que faltava, a nota fecha.
- **Não entrou**: o item volta a poder dar entrada; o próximo "Dar entrada no Bling" lança. A janela avisa que, se tinha entrado, soma em dobro.

As duas só liberam o botão depois de marcar "Conferi no Bling". Antes disso, a nota ficava presa em "Falta chegar" para sempre.

Depois que um item foi lançado, o recebimento não pode mais ser apagado. Nota fechada (inclusive com "Só conferi e guardei") também não pode ser apagada: fica o registro de quem fechou, e o WMS continua reconhecendo a nota se alguém escolher o mesmo XML de novo. Se alguém tocar em "Só conferi e guardei" em outro aparelho enquanto a nota está entrando no Bling, a nota fica fechada, o resto não entra e a tela avisa para conferir no Bling.
