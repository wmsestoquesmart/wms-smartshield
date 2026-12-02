# Separação e expedição

O caminho de um pedido: Bling → lista de separação → separar nas prateleiras → conferir na bancada → etiqueta impressa → PEDIDO PRONTO.

## De onde vêm os pedidos

O WMS busca no Bling, sozinho, a cada 2 minutos, os pedidos de venda nas situações escolhidas em **Administração › Separação**. Não tem botão de atualizar: a lista se atualiza sozinha. Pedido novo gera notificação nos celulares com o app. Se um pedido sai dessas situações no Bling antes de ser separado (cancelado, por exemplo), ele some da lista.

## A tela Separação

- No topo, em destaque, quantos pedidos há para separar.
- Filtro por transportadora (Correios, Azul, Shopee, Mercado Livre, Braspress…). Dá para marcar várias, e a escolha fica guardada no aparelho. Se o administrador escolheu transportadoras para você (Administração › Usuários), a tela mostra "Você vê só: …" e os pedidos das outras não aparecem.
- Cada pedido mostra número, cliente, transportadora e, se alguém já está separando, "nome · 2 de 3" com uma barrinha.
- Envio pelo Melhor Envio aparece com a transportadora de verdade, pelo serviço que o Bling manda: "éFácil" = **Latam** (aparece só "Latam"), PAC/SEDEX = Correios, e-commerce = Azul, .Package/.Com = Jadlog (30/11/2026). Serviço que o WMS não conhece aparece como "Melhor Envio · <serviço>".
- Os separados nas últimas 24 h ficam num quadro à parte, junto com **todos os que ainda faltam conferir, mesmo os mais antigos** (02/12/2026: antes, o separado e não conferido sumia da tela depois de 24 h). O que passou do limite de atraso mostra "há 30h" ou "há 3 dias" em vermelho e vai para o topo; o pedido ainda não separado que está atrasado ganha a mesma marca no card. "Ver pedidos" no aviso de atraso abre o quadro. No quadro, com quantos faltam conferir e uma barra (verde = conferidos). Os que faltam conferir aparecem primeiro, 4 por vez ("Ver mais"). Cada linha mostra a transportadora, os itens e a hora; passe o mouse para ver quem separou ou conferiu. Tocar no título recolhe o quadro, com quem separou, quem conferiu e a hora.

  **Todos os separados** abre a lista dos últimos 90 dias, separada por dia, com busca por número ou cliente e o botão **Filtros**: período (hoje, últimos 7, 30 ou 90 dias; o celular lembra a escolha), Conferidos / Falta conferir e Transportadora (pode marcar várias; mostra quantos pedidos cada uma tem no período; o aparelho lembra a escolha). Tocar abre o pedido. Para um pedido mais antigo, digite o número ou o cliente e toque em **Procurar "…" nos mais antigos**: o WMS guarda os separados por 18 meses.
- Pedido que sai da lista sem passar pelo WMS (mudou de situação no Bling antes de ser separado aqui, por exemplo conferido direto no Checkout) some da Separação, dos atrasados, do lote e da "mesma caixa", mas fica guardado para o indicador Uso do WMS. Se voltar para uma situação "a separar", volta para a lista. Pedido cancelado no Bling é apagado e não conta.
- No computador (tela larga), os pedidos aparecem lado a lado, em grade. A coluna da esquerda mostra **Por transportadora** (quantos pedidos de cada uma; tocar filtra, "Mostrar todas" limpa) e o bloco dos separados nas últimas 24 h. No celular a tela continua igual.

## Separar um pedido

Toque no pedido. A tela mostra, de cima para baixo:

- O pedido: número, cliente, caixa de envio, transportadora e quantos itens já foram separados (barrinha "1 de 3 itens").
- O cartão do item da vez, com o passo em que você está ("Passo 1 de 2" ou "Passo 2 de 2"):
  - em destaque, a placa do endereço (ex.: `R1-LA-P1-2`) e, ao lado, quanto pegar ("2 un", ou "1 cx · 50 filmes" na caixa de película);
  - embaixo, o nome do produto, o código e quantos há naquela prateleira, se informado;
  - se a prateleira tem dois produtos (posições A e B), a placa diz qual pegar ("Posição A · 1ª metade, à esquerda");
  - se o produto tem outros endereços, eles aparecem como "ou R2-…".
- **Ver rota no mapa:** o mapa fica escondido para a tela não ficar poluída. Toque para abrir a rota (sai da bancada, entra em cada rua até a prateleira mais funda e volta, pelo lado mais curto). A escolha fica guardada no aparelho.
- A lista dos itens, cada um com o endereço e a quantidade. O da vez fica com borda laranja, e os já separados ficam riscados, com um check verde. Tocar num item muda o item da vez.

Para separar cada item:

1. **Passo 1:** vá até a prateleira e bipe a etiqueta do endereço, não o produto.
   - Prateleira com dois produtos exige a etiqueta exata (A ou B). Com um produto só, vale qualquer etiqueta daquela prateleira.
   - Produto sem endereço: a placa fica amarela ("Sem endereço"). Pegue onde ele estiver e bipe a etiqueta da prateleira de onde você pegou. A tela sempre pede para confirmar (mesmo com 1 unidade) e mostra "ao confirmar, o produto passa a ficar nesta prateleira". Se bipou a etiqueta errada (a de baixo, a vizinha), toque **Bipar a etiqueta de novo**. Ao confirmar, o produto passa a ficar nela (vira o endereço principal) e a linha segue como as outras. Se o produto bipado não bate ou a linha não é aceita, o produto não fica guardado lá. Se a prateleira já tem outro produto, bipe a etiqueta da metade (`…A` ou `…B`); se já tem dois, use outra prateleira. Se ele não estava em prateleira nenhuma, toque **Não está em prateleira** e confirme a quantidade à mão (conta em "Confirmados sem endereço" nos Indicadores).
2. **Passo 2:** a tela confirma a etiqueta ("Etiqueta R1-LA-P1-2 confirmada"). Confira a quantidade (− e +) e toque **Separei 2 un**. Se bipou a prateleira errada, use **Bipar a etiqueta de novo**. Item com 1 unidade já é confirmado no bipe.
3. Caixa de película aparece sempre como caixa ("1 cx · 50 filmes"). Se ela não tem endereço próprio, a tela manda pegar no endereço do filme.
4. A quantidade pega é descontada do endereço. Chegou a 0, o produto sai daquele endereço.
5. Com todas as linhas completas, o pedido vira SEPARADO.

## Caixa de envio em 3D

O botão **Caixa X · 3D** aparece em cada pedido na lista da Separação, no lote, no topo do Separar pedido e na conferência na bancada. Ele abre a montagem da caixa em 3D, igual à da extensão do Checkout:

- a caixa escolhida, com as medidas, e cada produto numa cor (a legenda embaixo diz qual é qual e quantos);
- dá para girar com o dedo e aproximar com dois dedos;
- **Montar** mostra item por item, com a frase de onde colocar ("deitada, no fundo da caixa, no canto de trás à esquerda"); a barrinha volta ou avança os passos;
- se não couber numa caixa só, ou se algum produto não tem medida cadastrada, aparece um aviso.

**Ver em outra caixa:** no alto da janela ficam as caixas 11, 22, 33, 44 e 55. Cada uma diz se cabe tudo ou quantos itens faltam (ficariam de fora); a recomendada é a menor em que cabe tudo. Tocar numa caixa mostra o pedido montado nela e, se não couber, quais produtos ficariam de fora (na lista de baixo aparece "2 de fora" ao lado de cada produto).

O botão só abre a caixa, não o pedido. Na primeira vez, precisa de internet para carregar o 3D.

No canto de cima aparece o peso dos produtos, sem a caixa, com "≈" quando algum produto não tem peso cadastrado. Filme avulso (ex.: 30 folhas de UV privacidade lisa) entra como as caixas de película dele (30 folhas = 2 caixas de 25), como na extensão.

## Vários pedidos numa viagem só (lote)

Em Separação, toque em **Separar vários pedidos juntos**:

1. Escolha os pedidos tocando neles. O lote já começa com os pedidos do filtro de transportadora. Enquanto você escolhe, um painel fica fixo embaixo da tela, acima da barra de menu, com quantos pedidos estão marcados e os botões **Cancelar** e **Separar juntos**, para não precisar rolar até o fim da lista.
2. O mesmo produto vira uma linha só com a soma, mostrando quanto é de cada pedido. A rota passa uma vez em cada prateleira.
3. Ao confirmar uma linha, a quantidade é dividida na ordem dos pedidos e o endereço é descontado uma vez.
4. Cada pedido que fica completo já vira SEPARADO.
5. Na bancada, monte cada pedido separado: cada um é conferido sozinho e sai com a sua etiqueta.

## Conferir na bancada

Com tudo separado, toque **Cheguei na bancada: conferir**. A tela mostra o pedido no topo (caixa de envio, transportadora e "X de N produtos" conferidos) e, logo abaixo:

1. Bipe cada produto. Cada item mostra quantos já foram bipados ("1 de 2"): fica com borda laranja enquanto falta e verde com ✓ quando completa. A caixa de película aceita o código do filme. Produto sem código de barras: toque **Conferir à mão** no item.
2. Brinde: se a planilha PEDIDOS tem brinde para o cliente, aparece um quadro amarelo com o brinde. Coloque na caixa e toque **Coloquei o brinde**.
3. Mesma caixa: se o mesmo cliente tem outro pedido ainda não conferido (ex.: a máquina num pedido e os acessórios em outro), a tela pergunta. **Sim, mesma caixa** confere os dois juntos (os dois precisam estar separados), e sai só a etiqueta e a DANFE do pedido que tem o frete. Pedido da **Shopee ou do Mercado Livre nunca entra na mesma caixa** (02/12/2026): cada um sai com a etiqueta dele, e juntar imprimia só a de um.
4. Escolha a bancada e toque **Concluir e imprimir**. O botão só libera com tudo bipado e o brinde confirmado; antes disso ele diz o que falta ("faltam 2", "Procurando o brinde na planilha…"). Se a planilha estiver fora do ar, aparecem **Conferi o brinde por fora** (confira na planilha e toque nele) e **Tentar ler de novo**. Concluir de novo um pedido já conferido não imprime de novo: para isso use **Imprimir de novo**. Ao concluir, a tela mostra as quatro coisas feitas, cada uma com ✓ ou com o que deu errado: situação no Bling, impressão (etiqueta/DANFE na bancada), brinde e planilha. O botão grande abre direto a conferência do próximo pedido separado (Enter também).
   - Produto sem código de barras: toque na bolinha ao lado dele e confirme para conferir à mão.
   - Bipe errado (produto que não é do pedido, ou um a mais): a conferência mostra um aviso vermelho fixo e treme. O aviso só some no próximo bipe certo. O produto bipado certo pisca em verde.
   - Sem mouse no PC: o campo de bipe fica sempre ativo. Com tudo bipado, Enter (com o campo vazio) leva ao brinde, Enter de novo confirma o brinde e, com tudo certo, Enter conclui.
   - Dentro da conferência, da separação de um pedido e da contagem, a barra de baixo do celular some, para ninguém sair sem querer. Use a seta ← para voltar.
   - Câmera: a cada leitura aparece um aviso em cima da imagem, verde com o produto e quanto já foi conferido ("Cabo USB-C · 1 de 2") ou vermelho com o motivo ("Esse produto não é deste pedido"). O QR do Instagram da caixa é ignorado: a câmera pega o código de barras logo abaixo dele.
   - Pelo celular, a câmera da conferência lê um produto atrás do outro sem fechar; feche quando terminar. Com a câmera aberta, o botão voltar do Android só fecha a câmera.
5. A tela final mostra **Pedido conferido** e o que foi para a impressora (etiqueta de envio e DANFE). Dá para imprimir de novo ou mandar para a outra bancada. O WMS também:
   - muda a situação do pedido no Bling para a escolhida em Administração › Separação. Se o Bling não deixar ir para ela (02/12/2026: pedido de venda direta em "Em separação" só pode ir para "Verificado Interno", e o Bling responde "Não há transições definidas"), o WMS tenta as outras situações "Verificado" (Interno para venda direta, Externo para loja virtual). Se mesmo assim falhar, a busca automática tenta de novo depois (até 3 vezes, uma por hora); quando der certo, o pedido sai do Checkout do Bling e a pendência fica resolvida sozinha;
   - pega a etiqueta de envio (do Melhor Envio, se o envio for por lá; senão, do Bling). Só Correios, Melhor Envio (Azul, Latam), Loggi, Shopee e Mercado Livre têm etiqueta de envio. As outras transportadoras (Braspress, Rodonaves…) saem só com a DANFE, sem aviso. Shopee e Mercado Livre saem só com a etiqueta de envio, sem a DANFE simplificada (a etiqueta da Shopee já traz a DANFE no pé). Quando o PDF do Bling vem com a DANFE, a declaração de conteúdo ou a folha "Identificação do produto / Despache a sua venda" junto (Mercado Livre), a Bancada imprime só a página da etiqueta (28/11 e 01/12/2026). A etiqueta da Shopee vem do Bling no formato da impressora térmica (ZPL), e a Bancada converte e imprime sozinha;
   - imprime a DANFE simplificada 10 × 15 cm, se estiver ligada;
   - dá baixa do brinde no Bling;
   - marca PEDIDO PRONTO na planilha, menos nos pedidos da Shopee e do Mercado Livre, que não ficam na planilha: para eles o WMS não mexe nela nem cria pendência.

   Se uma dessas partes falhar, a tela final mostra o que deu errado, mas o pedido fica conferido. Nada se perde: o que falhou fica guardado no pedido e aparece em **Separação › Conferidos com pendência** (veja abaixo).

   A impressão é acompanhada. Por até 40 segundos depois de concluir, a linha "Impressão" diz o que está acontecendo na bancada: "Esperando a bancada 1 imprimir…", "Impresso às 14:02", "A bancada 1 não conseguiu imprimir: …" (o motivo que a Bancada mandou) ou "Bancada 1 sem sinal há 6 min" (a tela Bancada daquele PC está fechada ou o PC está desligado). Se passar dos 40 segundos sem imprimir, aparece "Ainda não saiu na bancada 1: confira a impressora". Com qualquer problema, o botão **Mandar p/ bancada 2** fica em destaque.

## Conferidos com pendência

Na Separação, logo abaixo dos números do topo, o bloco **N conferidos com pendência** lista cada pedido conferido em que alguma parte do Concluir falhou (situação no Bling, etiqueta de envio, DANFE simplificada, brinde ou planilha PEDIDOS), cada uma com o motivo. Para cada pendência:

- **Tentar de novo:** o WMS refaz só aquele passo (ex.: pede a etiqueta de novo ao Bling depois de ligar o escopo). Se der certo, a pendência sai do bloco; se ainda não der, ela fica com o motivo novo e "tentou de novo N vezes". A etiqueta e a DANFE nunca vão em dobro para a bancada: se já estiverem na fila, o WMS só marca como resolvido. O brinde também não baixa em dobro (refaz só o item que faltou). Na situação no Bling, se o pedido já andou no Bling (nota emitida, Atendido), o WMS não volta a situação para trás, só marca como resolvida. Na planilha, a linha é achada só pelo nome do cliente, então depois de 6 horas o WMS não tenta mais (poderia marcar outro pedido do mesmo cliente): marque PEDIDO PRONTO à mão e toque em **Resolvido por fora**.
- **Resolvido por fora:** para quando já foi feito de outro jeito (imprimiu pelo Bling, marcou a planilha à mão). O WMS não refaz nada, só tira do bloco, e guarda no pedido quem resolveu e como. Brinde que não baixou só pode ser marcado como resolvido por um admin (ou por quem tem a permissão Aprovações), porque fechar sem baixar deixa o Bling com saldo a mais.

No celular o bloco começa fechado, com o número de pendências no cabeçalho. Tocar abre, e o aparelho lembra a escolha.

O que é regra não vira pendência: Braspress, Rodonaves e outras sem etiqueta de envio (sai só a DANFE), e Shopee e Mercado Livre sem DANFE (sai só a etiqueta).

## Aviso da bancada parada

No topo da Separação aparece um aviso vermelho quando uma bancada tem impressão esperando há mais de 2 minutos, ou tem o que imprimir e está sem sinal há mais de 2 minutos (a tela Bancada daquele PC não consultou a fila), ou quando uma impressão parou depois de 3 falhas. O aviso diz o que fazer:

- Abrir a tela Bancada no PC daquela bancada. No computador, o próprio aviso tem **Abrir a Bancada 1 aqui**.
- Ou tocar **Mandar para a bancada 2**: tudo o que espera na bancada 1 vai para a 2, menos a impressão que a bancada 1 está imprimindo naquele momento, para não sair etiqueta em dobro.
- Impressão que parou de tentar (3 falhas): o aviso mostra o pedido e o motivo (ex.: link do Bling vencido, envio ainda não gerado no Melhor Envio). **Tentar de novo** põe de volta na fila. **Tirar da fila** faz a bancada parar de tentar, e o pedido vai para Conferidos com pendência, onde dá para refazer depois ou marcar **Resolvido por fora** (ex.: imprimiu pelo Bling). Sem isso o aviso não some, mesmo com a bancada conectada.

Se a outra bancada também está parada, o botão de mandar não aparece, e o aviso diz para abrir a tela Bancada num PC (ou conferir a impressora).

O aviso some sozinho quando a fila anda (a lista se atualiza a cada minuto).

## Bancada (impressão)

O PC de cada bancada fica aberto na tela **Bancada** (Configurações › "Usar este computador para imprimir as etiquetas", ou o endereço terminado em `#bancada`). Ele olha a fila a cada 8 segundos no expediente, a cada 1 minuto fora dele (antes das 8h, depois das 19h, sábado depois das 13h e domingo) e a cada 3 enquanto está imprimindo, e imprime etiqueta e DANFE de cada pedido conferido naquela bancada. Cada etiqueta fica reservada para o PC que vai imprimir, então dois PCs na mesma bancada não imprimem em dobro.

No PC, a tela Bancada fica sem o menu lateral (modo quiosque). Ela é só para computador: no app do celular ela não abre, e o botão "Usar este computador…" não aparece. Cada vez que a tela Bancada olha a fila, o WMS anota que aquela bancada está viva; é assim que a Separação e a tela de pedido concluído sabem quando uma bancada está "sem sinal".

Para imprimir sem abrir a janela de impressão, o Chrome desse PC precisa ser aberto com a opção `--kiosk-printing` e com a impressora térmica como padrão. Veja [Problemas comuns](10-problemas-comuns.md).

## Pedido atrasado

Pedido não conferido há mais de 24 horas (dá para mudar em Separação › Ajustes) gera um aviso na tela e notificação no aparelho, se permitida. As horas contam de quando o pedido entrou na separação (chegou numa das situações marcadas no Bling), não da data da venda. O mesmo pedido só avisa de novo depois de 2 horas. O aviso não aparece no meio da Administração, das Configurações, da Bancada e da conferência.

## Reabrir uma separação (admin)

Se algo foi separado errado, o admin pode reabrir o pedido: ele volta para "separando" com as linhas zeradas. O que a separação tirou da quantidade das prateleiras **volta para elas** (02/12/2026): ao separar de novo, bipe as etiquetas como da primeira vez, e o desconto acontece uma vez só (antes descontava duas vezes, e o produto podia sair do endereço sozinho). Produto que tinha acabado na prateleira volta para o mesmo endereço e a mesma posição; se a posição já tem outro produto, a tela avisa para marcar a posição em Endereços. Pedido separado em lote com outros devolve só a parte dele. Se a quantidade da prateleira foi acertada depois (contagem ou Prateleiras), ela não muda.
