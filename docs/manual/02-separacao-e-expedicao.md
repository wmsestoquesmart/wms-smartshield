# Separação e expedição

O caminho de um pedido: **Bling → lista de separação → separar nas prateleiras → conferir na bancada → etiqueta impressa → PEDIDO PRONTO**.

## De onde vêm os pedidos

- O WMS busca no Bling, **sozinho a cada 2 minutos**, os pedidos de venda nas situações escolhidas em **Administração › Separação**. Não existe botão de atualizar: a lista se atualiza sozinha.
- Pedido novo gera **notificação** nos celulares com o app.
- Se um pedido sai dessas situações no Bling antes de ser separado (cancelado, por exemplo), ele some da lista.

## A tela Separação

- No topo, em destaque, **quantos pedidos há para separar**.
- **Filtro por transportadora** (Correios, Azul, Shopee, Mercado Livre, Braspress…). Dá para marcar várias. A escolha fica guardada no aparelho.
- Cada pedido mostra número, cliente, transportadora e, se alguém já está separando, **"nome · 2 de 3"** com uma barrinha.
- Os **separados nas últimas 24 h** ficam num quadro à parte, com quantos **faltam conferir** e uma barra (verde = conferidos). Os que faltam conferir aparecem primeiro, 4 por vez ("Ver mais"); cada linha mostra a transportadora, os itens e a hora (passe o mouse para ver quem separou ou conferiu). Tocar no título recolhe o quadro, com quem separou, quem conferiu e a hora. **Todos os separados** abre a lista dos últimos 90 dias, separada por dia, com busca por número ou cliente e filtro Conferidos / Falta conferir; tocar abre o pedido. Para um pedido mais antigo, digite o número ou o cliente e toque em **Procurar "…" nos mais antigos**: o WMS guarda os separados por 18 meses.
- **Pedido que sai da lista sem passar pelo WMS** (mudou de situação no Bling antes de ser separado aqui, por exemplo conferido direto no Checkout) some da Separação, dos atrasados, do lote e da "mesma caixa", mas fica guardado para o indicador **Uso do WMS**. Se voltar para uma situação "a separar", volta para a lista. Pedido **cancelado** no Bling é apagado e não conta.
- **No computador (tela larga):** os pedidos aparecem lado a lado, em grade. A coluna da esquerda mostra **Por transportadora** (quantos pedidos de cada uma; tocar filtra, "Mostrar todas" limpa) e o bloco dos separados nas últimas 24 h. No celular a tela continua igual.

## Separar um pedido

Toque no pedido. A tela mostra, de cima para baixo:

- **O pedido:** número, cliente, caixa de envio, transportadora e quantos itens já foram separados (barrinha "1 de 3 itens").
- **O cartão do item da vez**, com o passo em que você está ("Passo 1 de 2" ou "Passo 2 de 2"):
  - em destaque, a **placa do endereço** (ex.: `R1-LA-P1-2`) e, ao lado, **quanto pegar** ("2 un", ou "1 cx · 50 filmes" na caixa de película);
  - embaixo, o nome do produto, o código e quantos há naquela prateleira, se informado;
  - se a prateleira tem **dois produtos** (posições A e B), a placa diz qual pegar ("Posição A · 1ª metade, à esquerda");
  - se o produto tem outros endereços, aparecem como "ou R2-…".
- **"Ver rota no mapa":** o mapa fica escondido para a tela ficar limpa. Toque para abrir a rota (sai da bancada, entra em cada rua até a prateleira mais funda e volta, pelo lado mais curto). A escolha fica guardada no aparelho.
- **A lista dos itens:** cada um com o endereço e a quantidade. O da vez fica com borda laranja e os já separados ficam riscados, com um check verde. Tocar num item muda o item da vez.

Para separar cada item:

1. **Passo 1:** vá até a prateleira e **bipe a etiqueta do endereço** (não o produto).
   - Prateleira com dois produtos exige a etiqueta exata (A ou B). Com um produto só, vale qualquer etiqueta daquela prateleira.
   - **Produto sem endereço:** a placa fica amarela ("Sem endereço"). Pegue onde ele estiver, toque "Peguei, confirmar a quantidade" e depois guarde numa prateleira em Endereços.
2. **Passo 2:** a tela confirma a etiqueta ("Etiqueta R1-LA-P1-2 confirmada"). Confira a quantidade (− e +) e toque **"Separei 2 un"**. Se bipou a prateleira errada, use "Bipar a etiqueta de novo". Item com 1 unidade já é confirmado no bipe.
3. **Caixa de película** aparece sempre como caixa ("1 cx · 50 filmes"). Se ela não tem endereço próprio, a tela manda pegar no endereço do filme.
4. A quantidade pega é descontada do endereço. Chegou a 0, o produto sai daquele endereço.
5. Com **todas** as linhas completas, o pedido vira **SEPARADO**.

## Caixa de envio em 3D

Em todo lugar que aparece o botão **"Caixa X · 3D"** (cada pedido na lista da Separação, o lote, o topo do Separar pedido e da conferência na bancada), tocar nele abre a **montagem da caixa em 3D**, igual à da extensão do Checkout:

- a caixa escolhida, com as medidas, e cada produto numa cor (a legenda embaixo diz qual é qual e quantos);
- dá para girar com o dedo e aproximar com dois dedos;
- **Montar** mostra item por item, com a frase de onde colocar ("deitada, no fundo da caixa, no canto de trás à esquerda"); a barrinha volta ou avança os passos;
- se não couber numa caixa só, ou se algum produto não tem medida cadastrada, aparece um aviso.

**Ver em outra caixa:** no alto da janela ficam as caixas **11, 22, 33, 44 e 55**. Cada uma diz se **cabe tudo** ou quantos itens **faltam** (ficariam de fora); a recomendada é a menor onde cabe tudo. Tocar numa caixa mostra o pedido montado nela e, se não couber, **quais produtos ficariam de fora** (na lista de baixo aparece "2 de fora" ao lado de cada produto).

O botão só abre a caixa: não abre o pedido. Precisa de internet para carregar o 3D na primeira vez.

- No canto de cima aparece o **peso** dos produtos (sem a caixa). Com "≈" quando algum produto não tem peso cadastrado.
- Filme avulso (ex.: 30 folhas de UV privacidade lisa) entra como as caixas de película dele (30 folhas = 2 caixas de 25), como na extensão.
## Vários pedidos numa viagem só (lote)

Em Separação, **"Pegar os produtos de vários pedidos numa viagem só"**:

1. Escolha os pedidos. O lote já parte dos pedidos do filtro de transportadora; há também **"Só de uma transportadora"**.
2. O mesmo produto vira uma linha só com a soma, mostrando quanto é de cada pedido. A rota passa uma vez em cada prateleira.
3. Ao confirmar uma linha, a quantidade é dividida na ordem dos pedidos e o endereço é descontado uma vez.
4. Cada pedido que fica completo já vira SEPARADO.
5. Na bancada, **monte cada pedido separado**: cada um é conferido sozinho e sai com a sua etiqueta.

## Conferir na bancada

Com tudo separado, toque **"Cheguei na bancada: conferir"**. A tela mostra o pedido no topo (caixa de envio, transportadora e "X de N produtos" conferidos) e, logo abaixo:

1. **Bipe cada produto.** Cada item mostra quantos já foram bipados ("1 de 2"): fica com borda laranja enquanto falta e verde com ✓ quando completa. A caixa de película aceita o código do filme. Produto sem código de barras: toque **"Conferir à mão"** no item.
2. **Brinde:** se a planilha PEDIDOS tem brinde para o cliente, aparece um quadro amarelo com o brinde. Coloque na caixa e toque **"Coloquei o brinde"**.
3. **Mesma caixa:** se o mesmo cliente tem outro pedido ainda não conferido (ex.: a máquina num pedido e os acessórios em outro), a tela pergunta. **"Sim, mesma caixa"** confere os dois juntos (os dois precisam estar separados): sai só a etiqueta e a DANFE do pedido que tem o frete.
4. Escolha a **bancada** e toque **"Concluir e imprimir"**. O botão só libera com tudo bipado e o brinde confirmado; antes disso ele diz o que falta ("faltam 2", "Procurando o brinde na planilha…"). Se a planilha estiver fora do ar, aparece "Conferi o brinde por fora" (confira na planilha e toque nele) e "Tentar ler de novo". Concluir de novo um pedido já conferido não imprime de novo: use **Imprimir de novo**. Ao concluir, a tela mostra as quatro coisas feitas, cada uma com ✓ ou com o que deu errado: **situação no Bling**, **impressão** (etiqueta/DANFE na bancada), **brinde** e **planilha**. O botão grande abre direto a conferência do **próximo pedido separado** (Enter também).
   - Produto sem código de barras: toque na **bolinha** ao lado dele e confirme para conferir à mão.
   - **Bipe errado** (produto que não é do pedido, ou um a mais): a conferência fica com um **aviso vermelho fixo** e treme; o aviso só some no próximo bipe certo. O produto bipado certo pisca em verde.
   - **Sem mouse no PC:** o campo de bipe fica sempre ativo. Com tudo bipado, **Enter** (com o campo vazio) leva ao brinde; Enter de novo confirma o brinde; com tudo certo, Enter conclui.
   - Dentro da conferência, da separação de um pedido e da contagem, a barra de baixo do celular some (para não sair sem querer); use a seta ← para voltar.
   - **Câmera:** a cada leitura aparece um aviso em cima da imagem: **verde** com o produto e quanto já foi conferido ("Cabo USB-C · 1 de 2"), ou **vermelho** com o motivo ("Esse produto não é deste pedido"). O **QR do Instagram** da caixa é ignorado: a câmera pega o código de barras logo abaixo dele.
   - Pelo celular, a câmera da conferência lê **um produto atrás do outro** sem fechar; feche quando terminar. O botão voltar do Android, com a câmera aberta, só fecha a câmera.
5. A tela final mostra **"Pedido conferido"** e o que foi para a impressora (etiqueta de envio e DANFE). Dá para **imprimir de novo** ou **mandar para a outra bancada**. O WMS também:
   - muda a situação do pedido no Bling para a escolhida em Administração › Separação;
   - pega a **etiqueta de envio** (do Melhor Envio, se o envio for por lá; senão, do Bling). Só **Correios, Melhor Envio (Azul, Latam), Loggi, Shopee e Mercado Livre** têm etiqueta de envio; as outras transportadoras (Braspress, Rodonaves…) saem **só com a DANFE**, sem aviso. **Shopee e Mercado Livre** saem **só com a etiqueta de envio**, sem a DANFE simplificada (a etiqueta da Shopee já traz a DANFE no pé). A etiqueta da Shopee vem do Bling no formato da impressora térmica (ZPL); a Bancada converte e imprime sozinha;
   - imprime a **DANFE simplificada** 10 × 15 cm, se ligada;
   - dá baixa do brinde no Bling;
   - marca **PEDIDO PRONTO** na planilha.

   Se uma dessas partes falhar, a tela final fica amarela com o aviso, mas o pedido fica conferido. Resolva o que falhou à mão (ex.: imprimir a etiqueta pelo Bling).

## Bancada (impressão)

O PC de cada bancada fica aberto na tela **Bancada** (Configurações › "Usar este computador para imprimir as etiquetas", ou o endereço terminado em `#bancada`). Ele olha a fila a cada 8 segundos no expediente, a cada 1 minuto fora dele (antes das 8h, depois das 19h, sábado depois das 13h e domingo) e a cada 3 enquanto está imprimindo e imprime etiqueta e DANFE de cada pedido conferido naquela bancada. Cada etiqueta é **reservada** pelo PC que vai imprimir: dois PCs na mesma bancada não imprimem em dobro. No PC, a tela Bancada fica sem o menu lateral (modo quiosque). A tela Bancada é só no computador: no app do celular ela não abre, e o botão "Usar este computador…" não aparece no celular.

Para imprimir sem abrir a janela de impressão, o Chrome desse PC precisa ser aberto com a opção `--kiosk-printing` e a impressora térmica como padrão. Veja [Problemas comuns](10-problemas-comuns.md).

## Pedido atrasado

Pedido não conferido há mais de **24 horas** (ajustável em Separação › Ajustes), contando de **quando o pedido entrou na separação** (chegou numa das situações marcadas no Bling), e não da data da venda, gera um aviso na tela e notificação no aparelho (se permitida). O mesmo pedido só avisa de novo depois de 2 horas. O aviso não aparece no meio da Administração, das Configurações, da Bancada e da conferência.

## Reabrir uma separação (admin)

Se algo foi separado errado, o admin pode reabrir o pedido: ele volta para "separando" com as linhas zeradas.
