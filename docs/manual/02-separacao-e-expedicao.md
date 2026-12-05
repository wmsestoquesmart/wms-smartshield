# Separação e expedição

O caminho de um pedido: Bling → lista de separação → separar nas prateleiras → conferir na bancada → etiqueta impressa → PEDIDO PRONTO.

## De onde vêm os pedidos

O WMS busca no Bling, sozinho, a cada 2 minutos, os pedidos de venda nas situações escolhidas nos **Ajustes da Separação** (engrenagem ao lado do título Separação, só admin). Não tem botão de atualizar: a lista se atualiza sozinha. Ao lado de "Sincronizado com o Bling" aparece há quanto tempo a lista chegou ("lista atualizada há 3 min"); sem internet, fica em vermelho "sem conexão: lista de há N min", para ninguém confiar numa lista velha (03/12/2026). Pedido novo gera notificação nos celulares com o app, **só de quem tem a tela Separação** e está com a conta aberta no celular (quem tocou em Sair não recebe; 03/12/2026); tocar no aviso de um pedido abre direto esse pedido (no meio de uma separação ou conferência, o WMS só avisa na tela, para você não perder o que estava fazendo). **Fora do expediente** (antes das 8h e depois das 19h de segunda a sexta, sábado depois das 13h e domingo) o celular não toca: os pedidos que chegam nesse horário ficam guardados e, na abertura do expediente, chega um aviso só, "N pedidos novos para separar" (03/12/2026). Nenhum pedido se perde: todos já estão na lista. Se um pedido sai dessas situações no Bling antes de ser separado (cancelado, por exemplo), ele some da lista.

## A tela Separação

- No topo, em destaque, quantos pedidos há para separar.
- Filtro por transportadora (Correios, Azul, Shopee, Mercado Livre, Braspress…). Dá para marcar várias, e a escolha fica guardada no aparelho. Se o administrador escolheu transportadoras para você (Administração › Usuários), a tela mostra "Você vê só: …" e os pedidos das outras não aparecem.
- **Procurar** (03/12/2026): o campo **Pedido ou cliente**, no alto da lista "A separar", filtra na hora pelo número do pedido, pelo número da loja (Shopee, Mercado Livre) ou pelo nome do cliente. Dá para bipar com o leitor: se sobrar um pedido só, ele abre direto (no lote, marca ou desmarca). Se o pedido está escondido pelo filtro de transportadora, a tela avisa e oferece **Mostrar todas**; se já foi separado, diz que está no quadro dos separados. Bipou algo que não é pedido (ex.: a etiqueta de uma prateleira) e nada foi achado: o campo se limpa sozinho e a tela avisa, para a lista não ficar escondida. A busca some ao sair da Separação, e a lista continua se atualizando sozinha mesmo com o cursor no campo (só espera enquanto alguém está digitando).
- Cada pedido mostra número, cliente, transportadora e, se alguém já está separando, "nome · 2 de 3" com uma barrinha.
- **Horário de coleta** (04/12/2026): a lista "A separar" fica na ordem da **próxima coleta** (o pedido que precisa sair primeiro fica em cima); no empate, como antes (data e número). Ao lado do cliente, cada pedido mostra a dele: "coleta 11:00", "coleta amanhã 10:00" ou "coleta seg 10:00" (a Braspress mostra a janela, "coleta 13:30–14:15"). Faltando menos de 30 minutos, fica **vermelho**. Se o pedido perdeu a coleta da manhã e a transportadora tem outra hoje à tarde (Correios 14:30, Azul/Melhor Envio 16:00), ele já mostra a da tarde ("coleta 16:00"; passando o mouse, "não saiu na das 10:30"). Só quando não há mais coleta hoje aparece "**passou das 11:00**" em vermelho, e ele vai para a do próximo dia. Pedido que chega depois do último horário do dia já entra na primeira coleta do próximo dia (sem o "passou"). Transportadora sem horário (veja a tabela abaixo) não mostra coleta e fica depois dos pedidos com coleta hoje.
- **Pedidos do mesmo cliente** (04/12/2026): pedidos do mesmo CPF/CNPJ que ainda não foram conferidos (ex.: a máquina com o frete da Azul e os acessórios sem transportadora) ficam **lado a lado** na lista, com o aviso "Vai junto com #…". O que não tem transportadora usa o horário de coleta do que tem o frete. Shopee e Mercado Livre nunca juntam.
- **Próxima coleta** (04/12/2026): no topo, um resumo, por exemplo "Próxima coleta: Correios 10:00 · 5 pedidos (2 separados)". Conta os pedidos a separar e os separados que ainda faltam conferir, respeitando o filtro de transportadora. Fica vermelho a menos de 30 minutos. **Separar juntos** (aparece quando há 2 ou mais pedidos dessa coleta para separar) abre o lote já com os pedidos dessa coleta marcados.

  Os horários (horário de Brasília) são os que o Eduardo passou em 04/12/2026; o administrador muda em Ajustes da Separação › aba Avisos › Horários de coleta:

  | Transportadora | Até quando (o pedido conferido) | Sábado |
  |---|---|---|
  | Shopee, Mercado Livre, J&T e Loggi (levar no ponto) | 11:00 | sim |
  | Correios (pedir a coleta) | 10:00 e 14:30 | só 10:00 |
  | Melhor Envio: Azul, Latam, Jadlog (e a Azul direto do Bling) | 10:30 e 16:00 | só 10:30 |
  | Braspress (pedir a coleta) | entre 13:30 e 14:15 | não |
  | Rodonaves | 14:30 | não |
  | Outras e sem transportadora | sem horário | — |

  Domingo não tem coleta. Feriado conta como dia normal (o WMS não sabe dos feriados). Envio pelo Melhor Envio com PAC/SEDEX aparece como Correios e segue o horário dos Correios.
- **Alarme da coleta** (04/12/2026, decisão 0025): **30 e 10 minutos antes** de cada horário da tabela acima (o administrador muda esses minutos, até 3 avisos, em Ajustes da Separação › aba Avisos › Alarme antes da coleta, desde 05/12/2026) (Braspress: às **13:30**, quando já pode pedir a coleta, e às **14:00**, 15 minutos antes do limite das 14:15), o WMS avisa quem tem a tela Separação, se houver pedido daquela coleta:
  - **No celular com o app:** chega uma notificação com **som próprio** (três rajadas de bipes agudos, no volume de **alarme** do celular) e vibração longa, mesmo com o app fechado. Exemplo: "**Coleta Correios às 14:30** · Faltam 30 min · 5 pedidos (3 sem conferir)". Tocar abre a Separação. O som próprio vem com o app novo: no app antigo a notificação chega com o som comum (atualize em Configurações › Versão).
  - **Com o WMS aberto na tela** (celular ou o PC da Bancada): toca um alarme de uns 2 segundos, diferente dos bipes, e aparece uma **faixa vermelha no topo**, em qualquer tela, com a coleta, quanto falta e quantos pedidos. **OK** fecha; **Ver pedidos** abre a Separação (não aparece no meio de um pedido, da conferência nem na Bancada, para não tirar ninguém do que está fazendo). Cada coleta ocupa uma linha só (o aviso de 10 min troca o de 30) e a linha sai sozinha quando o horário passa, mesmo que ninguém toque em OK.
  - **Quais pedidos contam:** só os que ainda faltam conferir (a separar e separados esperando a bancada). Pedido já conferido **não conta** (mudança de 04/12/2026): se todos os pedidos daquela transportadora já foram feitos, não avisa. "(3 sem conferir)" diz quantos faltam.
  - Cada aviso sai **uma vez**. Cada pessoa só recebe das transportadoras que vê (Administração › Usuários). Sábado, só os horários da manhã; domingo, nada.
  - Para desligar num aparelho: Configurações › Notificações › **Alarme do horário de coleta**. **Ouvir o alarme** toca o som para conhecer.
- **Pedidos atrasados** (03/12/2026): quando há pedido atrasado, uma faixa vermelha fica fixa no topo da Separação ("2 pedidos atrasados"). Tocar nela abre a lista (há quantas horas, em que etapa está, com quem e a transportadora); tocar num pedido abre ele. Veja "Pedido atrasado", abaixo.
- Pedido em que faltou produto na prateleira (veja "Faltou na prateleira", abaixo) mostra a faixa âmbar **Esperando produto · faltou …** com o código do produto, até ser separado.
- Envio pelo Melhor Envio aparece com a transportadora de verdade, pelo serviço que o Bling manda: "éFácil" = **Latam** (aparece só "Latam"), PAC/SEDEX = Correios, e-commerce = Azul, .Package/.Com = Jadlog (30/11/2026). Serviço que o WMS não conhece aparece como "Melhor Envio · <serviço>".
- Os separados nas últimas 24 h ficam num quadro à parte, junto com **todos os que ainda faltam conferir, mesmo os mais antigos** (02/12/2026: antes, o separado e não conferido sumia da tela depois de 24 h). Os que faltam conferir ficam na ordem da próxima coleta (04/12/2026) e cada linha começa com a coleta dele ("coleta 10:00", vermelho perto da hora ou "passou das 10:00"); no empate, quem espera há mais tempo vem antes. O que passou do limite de atraso mostra "há 30 h de exp." (horas de expediente) em vermelho; o que foi separado há mais de 24 h e ainda não está atrasado mostra o dia e a hora em que foi separado (ex.: "sex 18:02"); o pedido ainda não separado que está atrasado ganha a mesma marca no card. "Ver pedidos" no aviso de atraso abre o quadro. No quadro, com quantos faltam conferir e uma barra (verde = conferidos). Os que faltam conferir aparecem primeiro, 4 por vez ("Ver mais"). Cada linha mostra a transportadora, os itens e a hora; passe o mouse para ver quem separou ou conferiu. Tocar no título recolhe o quadro, com quem separou, quem conferiu e a hora.

  **Todos os separados** abre a lista dos últimos 30 dias (03/12/2026: antes 90; com uns 100 pedidos por dia, 90 dias não cabiam numa lista só), separada por dia, com busca por número ou cliente e o botão **Filtros**: período (hoje, últimos 7, 30 ou 90 dias; 90 dias demora um pouco mais para abrir; o celular lembra a escolha; ou **Escolher os dias…**, que abre um calendário: toque no primeiro dia e depois no último (os dois contam; para um dia só, toque duas vezes nele; até 1 ano; dia depois de hoje não dá). O botão passa a mostrar a faixa, como "23/11 a 02/12". A faixa de dias não fica guardada: ao abrir a tela de novo, volta o período de antes; aqui a faixa alcança os 18 meses guardados, então serve para ver pedidos com mais de 90 dias sem precisar da busca), Conferidos / Falta conferir e Transportadora (pode marcar várias; mostra quantos pedidos cada uma tem no período; o aparelho lembra a escolha). Tocar abre o pedido. Para um pedido mais antigo, digite o número ou o cliente e toque em **Procurar "…" nos mais antigos**: o WMS guarda os separados por 18 meses.
- Pedido que sai da lista sem passar pelo WMS (mudou de situação no Bling antes de ser separado aqui, por exemplo conferido direto no Checkout) some da Separação, dos atrasados, do lote e da "mesma caixa", mas fica guardado para o indicador Uso do WMS. Se voltar para uma situação "a separar", volta para a lista. Pedido cancelado no Bling é apagado e não conta.
- No computador (tela larga), os pedidos aparecem lado a lado, em grade. A coluna da esquerda mostra **Por transportadora** (quantos pedidos de cada uma; tocar filtra, "Mostrar todas" limpa) e o bloco dos separados nas últimas 24 h. No celular a tela continua igual.

## Separar um pedido

Toque no pedido. Abrir só para olhar **não prende** o pedido (03/12/2026): ele só passa para o seu nome ("separando") quando você separa o primeiro item. Se sair sem separar nada, ele continua "a separar" para os colegas. Se outra pessoa já começou o pedido, o WMS pergunta antes: "Fulano está separando o #1234 (já separou 2 de 5 itens). Assumir?". **Voltar** não mexe em nada; **Assumir** abre o pedido, e ele passa para o seu nome quando você separar o próximo item. Combine com a pessoa para não irem os dois à mesma prateleira.

**Quem abriu há pouco** (03/12/2026): quem abre um pedido para separar fica com ele por 10 minutos (renova a cada item separado). Na lista, o card mostra "Fulano abriu há 2 min"; o lote não marca esse pedido sozinho; e quem tocar nele recebe a pergunta "Fulano abriu o #1234. Assumir?". Isso evita que duas pessoas saiam atrás dos mesmos pedidos na segunda de manhã. Recarregou a página ou o PIN foi pedido de novo e, nesse tempo, outra pessoa pegou o pedido: a pergunta aparece antes de voltar a ele.

A tela do pedido mostra, de cima para baixo:

- O pedido: número, cliente, caixa de envio, transportadora e quantos itens já foram separados (barrinha "1 de 3 itens").
- O cartão do item da vez, com o passo em que você está ("Passo 1 de 2" ou "Passo 2 de 2"):
  - em destaque, a placa do endereço (ex.: `R1-LA-P1-2`) e, ao lado, quanto pegar ("2 un", ou "1 cx · 50 filmes" na caixa de película);
  - embaixo, o nome do produto, o código e quantos há naquela prateleira, se informado;
  - se a prateleira tem dois produtos (posições A e B), a placa diz qual pegar com o lado primeiro e em destaque ("ESQUERDA · posição A"; com 3 ou mais posições, "3ª de 4, contando da esquerda · posição C"). Desde 03/12/2026 a separação não fala mais em "1ª metade do caminho": isso fica só em Endereços, onde se monta a prateleira;
  - se o produto tem outros endereços, eles aparecem como "ou R2-…".
- **Ver rota no mapa:** o mapa fica escondido para a tela não ficar poluída. Toque para abrir a rota (sai da bancada, entra em cada rua até a prateleira mais funda e volta, pelo lado mais curto). A escolha fica guardada no aparelho.
- A lista dos itens, cada um com o endereço e a quantidade. O da vez fica com borda laranja, e os já separados ficam riscados, com um check verde. Tocar num item muda o item da vez.

Para separar cada item:

1. **Passo 1:** vá até a prateleira e bipe a etiqueta do endereço, não o produto.
   - Prateleira com dois produtos exige a etiqueta exata (A ou B). Com um produto só, vale qualquer etiqueta daquela prateleira.
   - Produto sem endereço: a placa fica amarela ("Sem endereço"). Pegue onde ele estiver e bipe a etiqueta da prateleira de onde você pegou. Prateleira de 3 ou mais posições com um produto sem posição marcada: a tela recusa e pede para marcar antes a posição dele em Endereços › Prateleiras (ou bipar outra prateleira, ou tocar em **Não está em prateleira**). A tela sempre pede para confirmar (mesmo com 1 unidade) e mostra "ao confirmar, o produto passa a ficar nesta prateleira". Se bipou a etiqueta errada (a de baixo, a vizinha), toque **Bipar a etiqueta de novo**. Ao confirmar, o produto passa a ficar nela (vira o endereço principal) e a linha segue como as outras. Se o produto bipado não bate ou a linha não é aceita, o produto não fica guardado lá. Se a prateleira já tem outro produto, bipe a etiqueta da metade (`…A` ou `…B`); se já tem dois, use outra prateleira. Se ele não estava em prateleira nenhuma, toque **Não está em prateleira** e confirme a quantidade à mão (conta em "Confirmados sem endereço" nos Indicadores).
2. **Passo 2:** a tela confirma a etiqueta ("Etiqueta R1-LA-P1-2 confirmada") e mostra, grande, quanto pegar. Pegue e toque **Separei 2 un** (não tem mais campo para digitar nem − e +: se não tem tudo, use **Faltou na prateleira**, abaixo). Se bipou a prateleira errada, use **Bipar a etiqueta de novo**. Item com 1 unidade já é confirmado no bipe. Produto sem endereço continua pedindo a confirmação de que vai ficar na prateleira bipada.
   - No passo 2, bipar o código do produto (ou ele entrar na câmera enquanto você pega) não desfaz nada: só aparece o lembrete "toque em Separei". A etiqueta e a confirmação continuam. Com leitor (celular com leitor ou PC), bipar outra etiqueta no passo 2 troca a prateleira, e a mesma etiqueta só lembra de tocar em Separei (02/12/2026).
   - Bipe errado (etiqueta de outra prateleira, código de produto, metade errada): toca o som de erro e aparece um aviso vermelho dentro do cartão do item, dizendo o que foi lido e o endereço certo ("R2-LA-P1-3 não é o endereço de ESP-G. Vá até R1-LA-P2-3 e bipe a etiqueta"). O aviso fica até o próximo bipe certo (ou toque nele para fechar). O campo fica vazio para bipar de novo.
   - Bipe certo faz um bip curto. Quando a última linha do pedido é separada, toca o som de "pedido pronto" (três notas).
3. Caixa de película aparece sempre como caixa ("1 cx · 50 filmes"). Se ela não tem endereço próprio, a tela manda pegar no endereço do filme.
4. A quantidade pega é descontada do endereço. Chegou a 0, o produto sai daquele endereço.
5. Com todas as linhas completas, o pedido vira SEPARADO.

### Faltou na prateleira (02/12/2026)

Quando a prateleira não tem tudo (ou não tem nada), toque **Faltou na prateleira**. O botão aparece no passo 1 e no passo 2 de cada item.

- Abre a janela **Quantos você pegou?**, com − e + e o número grande (de 0 até um a menos do que o pedido pede). No passo 1 a etiqueta ainda não foi bipada: a janela registra que você não pegou nada. Se pegou uma parte, bipe a etiqueta primeiro e use o "Faltou" no passo 2.
- Se o produto tem outro endereço (reserva), a janela mostra a etiqueta dele ("Tem também em: R2-LA-P1-1 · 5 aqui"). Para buscar o resto lá, toque **Peguei 2: buscar o resto na outra prateleira** (ou **Ir à outra prateleira**, se não pegou nada): o que você pegou é gravado, nada é registrado como falta e o item continua aberto com o que falta. Bipe a etiqueta da outra prateleira. A etiqueta da prateleira onde faltou fica recusada nesse item ("R1-LA-P1-1 é a prateleira onde faltou"): assim a câmera, ainda virada para ela, não confirma o resto sozinha. Se achou mais ali, toque no item e bipe de novo.
- **Registrar a falta**: o que você pegou é gravado (e descontado da prateleira), o item continua aberto com o que falta, a tela passa para o próximo item, e:
  - o pedido aparece na lista da Separação com a faixa âmbar **Esperando produto · faltou CB-1-CC** (todos veem, inclusive o administrador);
  - o produto entra na **contagem de hoje**, no começo da lista, marcado "faltou" (caixa de película: conta o filme; kit de acessórios: os componentes). Entra mesmo que esteja desligado no WMS (ex.: ESP-G de um kit). Nos dias seguintes ele continua entrando primeiro até ser contado. Produto sem SKU não entra na contagem, e a tela avisa.
- O item que faltou mostra "faltou 1" na lista de itens do pedido. Quando só sobrar o que faltou, a tela avisa e mostra **Voltar para a lista**. Quando o produto chegar (ou se achar), abra o pedido e separe o resto normalmente; com tudo separado, o "Esperando produto" some.
- No lote, a falta vale para a linha somada: o que você pegou é dividido na ordem dos pedidos, e só o pedido que ficou sem a parte dele fica "Esperando produto". O "faltou N" da linha do lote é a soma do que faltou em todos os pedidos.
- Repetir o envio (internet caiu e tocou de novo) não registra a falta duas vezes. Reabrir a separação apaga o "Esperando produto" das faltas antigas.

### Separar com a câmera (02/12/2026)

O botão da câmera no campo de bipe abre a câmera, e ela **fica aberta de um item para o outro** (antes ela lia uma etiqueta e fechava).

- Por cima da imagem aparecem o endereço da vez, quanto pegar e o produto. No passo 2 aparecem ali mesmo os botões **Separei N**, **Faltou** e **Bipar de novo**: não precisa fechar a câmera.
- Depois de uma leitura certa, a câmera espera 1,5 s antes de ler outra (andando, ela pegaria a etiqueta vizinha). Leitura errada mostra o motivo em vermelho, toca o som de erro e vibra, e a câmera continua aberta.
- Com a janela do "Faltou" aberta, a câmera não lê nada.
- Ela fecha sozinha quando o pedido termina (ou quando você registra a falta do último item que sobrou). Para fechar antes, toque **Fechar**.

## Caixa de envio em 3D

O botão **Caixa X · 3D** aparece em cada pedido na lista da Separação, no lote, no topo do Separar pedido e na conferência na bancada. Ele abre a montagem da caixa em 3D, com a mesma regra de caixas que a extensão do Checkout usava:

- a caixa escolhida, com as medidas, e cada produto numa cor (a legenda embaixo diz qual é qual e quantos);
- dá para girar com o dedo e aproximar com dois dedos;
- **Montar** mostra item por item, com a frase de onde colocar ("deitada, no fundo da caixa, no canto de trás à esquerda"); a barrinha volta ou avança os passos;
- se não couber numa caixa só, ou se algum produto não tem medida cadastrada, aparece um aviso.

**Ver em outra caixa:** no alto da janela ficam as caixas 11, 22, 33, 44 e 55. Cada uma diz se cabe tudo ou quantos itens faltam (ficariam de fora); a recomendada é a menor em que cabe tudo. Tocar numa caixa mostra o pedido montado nela e, se não couber, quais produtos ficariam de fora (na lista de baixo aparece "2 de fora" ao lado de cada produto).

O botão só abre a caixa, não o pedido. Na primeira vez, precisa de internet para carregar o 3D.

No canto de cima aparece o peso dos produtos, sem a caixa, com "≈" quando algum produto não tem peso cadastrado. Filme avulso (ex.: 30 folhas de UV privacidade lisa) entra como as caixas de película dele (30 folhas = 2 caixas de 25), como na extensão.

## Vários pedidos numa viagem só (lote)

Em Separação, toque em **Separar vários pedidos juntos**:

1. Escolha os pedidos tocando neles. O lote já começa com os **15 primeiros da lista** do filtro de transportadora (03/12/2026; antes vinham todos marcados; desde 04/12/2026 a lista vem na ordem da coleta, então são os que precisam sair primeiro), menos os que outra pessoa abriu há menos de 10 minutos. **Só da próxima coleta (10:00)** marca só os pedidos da próxima coleta (o mesmo que tocar **Separar juntos** no resumo do topo). Se algum marcado foi aberto por outra pessoa, o WMS pergunta antes ("Assumir?"). Cabem **até 40 pedidos** por viagem: o painel de baixo mostra "12 marcados · até 40 por viagem", e com 40 marcados a tela não deixa marcar outro (desmarque um antes). **Marcar todos** marca os 40 primeiros da lista. Enquanto você escolhe, um painel fica fixo embaixo da tela, acima da barra de menu, com quantos pedidos estão marcados e os botões **Cancelar** e **Separar juntos**, para não precisar rolar até o fim da lista.
2. O mesmo produto vira uma linha só com a soma, mostrando quanto é de cada pedido. A rota passa uma vez em cada prateleira.
3. Ao confirmar uma linha, a quantidade é dividida na ordem dos pedidos e o endereço é descontado uma vez. Abrir o lote e desistir não prende nenhum pedido: cada um só passa para o seu nome quando recebe a primeira parte separada. Se algum pedido escolhido já está com outra pessoa, o WMS pergunta antes de abrir o lote.
4. Cada pedido que fica completo já vira SEPARADO.
5. Na bancada, monte cada pedido separado: cada um é conferido sozinho e sai com a sua etiqueta.

## Conferir na bancada

Com tudo separado, toque **Cheguei na bancada: conferir**. A tela mostra o pedido no topo (caixa de envio, transportadora e "X de N produtos" conferidos) e, logo abaixo:

- **Aviso da nota fiscal** (03/12/2026): assim que o pedido fica separado e de novo ao abrir a conferência, o WMS olha a nota do pedido no Bling. Se o pedido ainda **não tem nota** ou a nota **ainda não foi autorizada** na SEFAZ, aparece uma faixa vermelha no topo, antes do primeiro bipe. Ela não impede nada: dá para conferir e concluir, mas a DANFE e a etiqueta podem não sair no Concluir (aí viram pendência). Avise quem emite as notas e toque **Olhar de novo** depois que a nota sair. Com a nota autorizada, não aparece nada, e o Concluir fica mais rápido (a DANFE já foi lida).

1. Bipe cada produto. Cada item mostra quantos já foram bipados ("1 de 2"): fica com borda laranja enquanto falta e verde com ✓ quando completa. A caixa de película aceita o código do filme. Produto sem código de barras: toque **Conferir à mão** no item.
2. Brinde: se a planilha PEDIDOS tem brinde para o cliente, aparece um quadro amarelo com o brinde. Coloque na caixa e toque **Coloquei o brinde**. Pedido da **Shopee ou do Mercado Livre** não fica na planilha: o WMS nem procura e não mostra nada de brinde (03/12/2026), e o **Concluir** não espera por ela (antes, um comprador com o mesmo nome de um lojista podia receber o brinde do outro).
3. Mesma caixa: se o mesmo cliente tem outro pedido ainda não conferido (ex.: a máquina num pedido e os acessórios em outro), a tela pergunta. **Sim, mesma caixa** confere os dois juntos (os dois precisam estar separados), e sai só a etiqueta e a DANFE do pedido que tem o frete. Pedido da **Shopee ou do Mercado Livre nunca entra na mesma caixa** (02/12/2026): cada um sai com a etiqueta dele, e juntar imprimia só a de um. **Só o mesmo cliente de verdade** (03/12/2026): o nome igual não basta. Se os dois pedidos têm CPF/CNPJ no Bling, os números precisam ser iguais; se algum não tem, a cidade de entrega precisa ser a mesma. Assim, dois clientes diferentes com o mesmo nome não recebem a pergunta.
   - **Máquina de recorte** (02/12/2026): quando o cliente comprou a máquina em outro pedido feito junto, a nota e a etiqueta de envio saem **sempre pelo pedido da máquina**, em qualquer transportadora, mesmo que esse pedido não esteja na lista da separação (ele costuma estar "Atendido" no Bling). A conferência avisa: "Máquina de recorte junto: pedido #N". Ponha a máquina na caixa; o pedido das películas não imprime nada. Transportadora sem etiqueta de envio (Braspress): sai só a DANFE da máquina.
4. Escolha a bancada e toque **Concluir e imprimir**. O botão só libera com tudo bipado e o brinde confirmado; antes disso ele diz o que falta ("faltam 2", "Procurando o brinde na planilha…"). Depois do toque, o botão vira **Concluindo…** e aparece no meio da tela um aviso com uma rodinha: "Concluindo o pedido no Bling e mandando a impressão para a bancada 1… Não feche esta tela." Isso pode levar alguns segundos (às vezes mais de um minuto, quando o Bling está lento). Passando de 10 segundos, o aviso diz "Está demorando mais que o normal. Não feche: o WMS continua tentando." Não feche nem recarregue a tela. Se der erro (internet caiu, servidor demorou demais), o aviso some e aparece a mensagem: confira se o pedido já ficou conferido antes de tocar de novo; tocar de novo não lança em dobro. O mesmo aviso aparece ao abrir um pedido ou um lote. Se a planilha estiver fora do ar, aparecem **Conferi o brinde por fora** (confira na planilha e toque nele) e **Tentar ler de novo**. Concluir de novo um pedido já conferido não imprime de novo: para isso use **Imprimir de novo**. Ao concluir, a tela mostra as quatro coisas feitas, cada uma com ✓ ou com o que deu errado: situação no Bling, impressão (etiqueta/DANFE na bancada), brinde e planilha. Em pedido da **Shopee** ou do **Mercado Livre** (que não têm brinde nem planilha), a lista começa pelo **nome do cliente** e, no lugar de brinde e planilha, mostra os **itens do pedido**. A lista ocupa a largura toda da tela. O botão grande abre direto a conferência do próximo pedido separado (Enter também).
   - **Muitas unidades do mesmo produto** (02/12/2026): não precisa bipar uma por uma. No 1º bipe de um item com mais de 3 unidades, aparece o quadro **Quantas tem na mão?**, com o campo vazio e o total do pedido ao lado ("de 10"). Conte o que está na mão (junto com o que bipou), digite o número e toque **Confirmar** (no PC, Enter). Enter com o campo vazio não marca nada: pede o número. O número digitado não some se a tela se atualizar sozinha (por exemplo, quando chega o brinde da planilha). O produto já foi conferido pelo código no 1º bipe; o número só diz quantos são. Se tem menos que o pedido, o item fica com o que você informou e você bipa o resto. Caixa de película: o número é em caixas, e embaixo aparece quantos filmes dá. Não quer usar? Toque **Vou bipar um por um** e siga bipando.
   - Com o quadro aberto, pode bipar normalmente: bipar outro produto fecha o quadro e conta o outro produto; bipar o mesmo produto soma 1, como sempre. No PC com leitor, o bipe que cair no campo do número não é confundido com quantidade. Se você digitou o número e bipou o próximo produto sem dar Enter, o número é gravado antes. Número curto digitado no quadro é sempre quantidade.
   - Mesma caixa: se o número passa do que o pedido pede, o que sobra vai para o mesmo produto do outro pedido ("5 para o #100 e 5 para o #101"). Só o que sobrar depois disso não vai na caixa.
   - Com a câmera aberta, a pergunta aparece na própria câmera (02/12/2026): ajuste o número com − e + e toque em **N certo**, ou em **Um por um**. Não precisa fechar a câmera.
   - Produto sem código de barras: toque na bolinha ao lado dele e confirme para conferir à mão.
   - Bipe errado (produto que não é do pedido, ou um a mais): a conferência toca o som grave de erro, mostra um aviso vermelho fixo e treme. O aviso só some no próximo bipe certo. O produto bipado certo faz um bip curto e pisca em verde. Ao concluir o pedido, toca o som de "pedido pronto". O som liga e desliga em Configurações › Bipes e leitor.
   - Sem mouse no PC: o campo de bipe fica sempre ativo. Com tudo bipado, Enter (com o campo vazio) leva ao brinde, Enter de novo confirma o brinde e, com tudo certo, Enter conclui.
   - Dentro da conferência, da separação de um pedido e da contagem, a barra de baixo do celular some, para ninguém sair sem querer. Use a seta ← para voltar.
   - Câmera: a cada leitura aparece um aviso em cima da imagem, verde com o produto e quanto já foi conferido ("Cabo USB-C · 1 de 2") ou vermelho com o motivo ("Esse produto não é deste pedido"). O QR do Instagram da caixa é ignorado: a câmera pega o código de barras logo abaixo dele.
   - Pelo celular, a câmera da conferência lê um produto atrás do outro sem fechar; feche quando terminar. **Por cima da imagem fica a lista do pedido** (02/12/2026), com o que já foi conferido (verde), o que está pela metade (amarelo) e o que falta: dá para conferir o pedido inteiro sem sair da câmera. Quando tudo bate, aparece o botão **Fechar a câmera**. A câmera também abre mais rápido: fica ligada por 45 segundos depois de fechar (abrir de novo é na hora) e lê em resolução menor. Com a câmera aberta, o botão voltar do Android só fecha a câmera.
5. A tela final mostra **Pedido conferido** e o que foi para a impressora (etiqueta de envio e DANFE). Dá para imprimir de novo ou mandar para a outra bancada. O WMS também:
   - muda a situação do pedido no Bling para a escolhida nos Ajustes da Separação. Se o Bling não deixar ir para ela (02/12/2026: pedido de venda direta em "Em separação" só pode ir para "Verificado Interno", e o Bling responde "Não há transições definidas"), o WMS tenta as outras situações "Verificado" (Interno para venda direta, Externo para loja virtual). Se mesmo assim falhar, a busca automática tenta de novo depois (até 3 vezes, uma por hora); quando der certo, o pedido sai do Checkout do Bling e a pendência fica resolvida sozinha;
   - pega a etiqueta de envio (do Melhor Envio, se o envio for por lá; senão, do Bling). Só Correios, Melhor Envio (Azul, Latam), Loggi, Shopee e Mercado Livre têm etiqueta de envio. As outras transportadoras (Braspress, Rodonaves…) saem só com a DANFE, sem aviso. Shopee e Mercado Livre saem só com a etiqueta de envio, sem a DANFE simplificada (a etiqueta da Shopee já traz a DANFE no pé). Quando o PDF do Bling vem com a DANFE, a declaração de conteúdo ou a folha "Identificação do produto / Despache a sua venda" junto (Mercado Livre), a Bancada imprime só a página da etiqueta (28/11 e 01/12/2026). A etiqueta da Shopee vem do Bling no formato da impressora térmica (ZPL), e a Bancada converte e imprime sozinha;
   - imprime a DANFE simplificada 10 × 15 cm, se estiver ligada;
   - dá baixa do brinde no Bling;
   - marca PEDIDO PRONTO na planilha, menos nos pedidos da Shopee e do Mercado Livre, que não ficam na planilha: para eles o WMS não mexe nela nem cria pendência. **Pedido da máquina de recorte** (02/12/2026): se a planilha das máquinas estiver ligada (Separação › Ajustes › Pedidos e bancada › Conferência na bancada), ele é marcado de EXPEDIÇÃO para PEDIDO PRONTO nela (a FASE fica na coluna E), e não na PEDIDOS. Isso acontece depois de mandar as etiquetas para a bancada, como na PEDIDOS. Se o nome do cliente não estiver na planilha das máquinas, vira pendência "Planilha das máquinas", com "Tentar de novo". Os outros pedidos do mesmo cliente (películas, acessórios) continuam na PEDIDOS. Sem a planilha das máquinas ligada, tudo segue como antes. **Número da nota** (02/12/2026): junto com o PEDIDO PRONTO, o WMS escreve o número da NF-e do Bling na coluna **NF** da linha (nas duas planilhas; vale título NF, NF-e, NOTA, NOTA FISCAL ou Nº NF), só se ela estiver vazia. Pedido ainda sem nota no Bling: marca PEDIDO PRONTO e deixa a NF em branco.

   A tela final mostra cada parte com um visto verde (feito), um X (deu errado) ou em cinza (não se aplica ou não está configurado, 03/12/2026): "Situação no Bling" fica cinza quando nenhuma situação foi escolhida em Separação › Ajustes (o Bling não muda), e "Planilha" fica cinza quando a planilha PEDIDOS não está ligada. Assim um problema de configuração não passa por "feito".

   Se uma dessas partes falhar, a tela final mostra o que deu errado, mas o pedido fica conferido. Nada se perde: o que falhou fica guardado no pedido e aparece em **Separação › Conferidos com pendência** (veja abaixo).

   A impressão é acompanhada. Por até 40 segundos depois de concluir, a linha "Impressão" diz o que está acontecendo na bancada: "Esperando a bancada 1 imprimir…", "Impresso às 14:02", "A bancada 1 não conseguiu imprimir: …" (o motivo que a Bancada mandou) ou "Bancada 1 sem sinal há 6 min" (a tela Bancada daquele PC está fechada ou o PC está desligado). Se passar dos 40 segundos sem imprimir, aparece "Ainda não saiu na bancada 1: confira a impressora". Com qualquer problema, o botão **Mandar p/ bancada 2** fica em destaque.

## Conferidos com pendência

Na Separação, logo abaixo dos números do topo, o bloco **N conferidos com pendência** lista cada pedido conferido em que alguma parte do Concluir falhou (situação no Bling, etiqueta de envio, DANFE simplificada, brinde ou planilha PEDIDOS), cada uma com o motivo. Para cada pendência:

- **Tentar de novo:** o WMS refaz só aquele passo (ex.: pede a etiqueta de novo ao Bling depois de ligar o escopo). Se der certo, a pendência sai do bloco; se ainda não der, ela fica com o motivo novo e "tentou de novo N vezes". A etiqueta e a DANFE nunca vão em dobro para a bancada: se já estiverem na fila, o WMS só marca como resolvido. O brinde também não baixa em dobro (refaz só o item que faltou). Na situação no Bling, se o pedido já andou no Bling (nota emitida, Atendido), o WMS não volta a situação para trás, só marca como resolvida. Na planilha, a linha é achada só pelo nome do cliente, então depois de 6 horas o WMS não tenta mais (poderia marcar outro pedido do mesmo cliente): marque PEDIDO PRONTO à mão e toque em **Resolvido por fora**.
- **Resolvido por fora:** para quando já foi feito de outro jeito (imprimiu pelo Bling, marcou a planilha à mão). O WMS não refaz nada, só tira do bloco, e guarda no pedido quem resolveu e como. Brinde que não baixou só pode ser marcado como resolvido por um admin (ou por quem tem a permissão Aprovações), porque fechar sem baixar deixa o Bling com saldo a mais.

No celular o bloco começa fechado, com o número de pendências no cabeçalho. Tocar abre, e o aparelho lembra a escolha.

O que é regra não vira pendência: Braspress, Rodonaves e outras sem etiqueta de envio (sai só a DANFE), e Shopee e Mercado Livre sem DANFE (sai só a etiqueta).

**Entrega na cidade e em mãos** (05/12/2026): pedido sem logística no Bling pega a forma de envio da coluna FORMA DE ENVIO da planilha PEDIDOS. Quando ela diz "cidade" ou "em mãos", o pedido aparece sempre como **Cidade** (também o "em mãos"; no cartão e no filtro de transportadora), sem horário de coleta nem alarme. No Concluir, nada vai para a impressora (nem etiqueta de envio nem DANFE) e isso não vira pendência; a planilha continua sendo marcada como PEDIDO PRONTO. Se a linha da planilha ainda não existia quando o pedido chegou (ex.: Correa & Fabri #11081), a busca automática lê a planilha de novo a cada 20 minutos, e o Concluir também lê na hora.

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

Abaixo fica a lista das etiquetas das últimas 12 horas daquela bancada, 30 por vez: quando há mais, aparece "Mostrando 30 de 84" e o botão **Ver mais**. O campo **Procurar** acha pelo número do pedido ou pelo nome do cliente nos últimos 7 dias, para reimprimir uma etiqueta de mais cedo sem pegar o celular (03/12/2026). Cada linha tem **Imprimir de novo**.

Para imprimir sem abrir a janela de impressão, o Chrome desse PC precisa ser aberto com a opção `--kiosk-printing` e com a impressora térmica como padrão. Veja [Problemas comuns](10-problemas-comuns.md).

O PC da Bancada também toca o **alarme da coleta** (veja "Alarme da coleta", acima). O Chrome só deixa uma página tocar som depois que alguém toca nela; para tocar sozinho, o atalho precisa também da opção `--autoplay-policy=no-user-gesture-required` (04/12/2026). O texto pronto do atalho, com as duas opções, está na tela Bancada › **Como deixar a impressão automática**: refaça o atalho com ele e abra o Chrome por ele com todas as janelas do Chrome fechadas. Sem a opção, a faixa aparece e diz "Toque em OK para ouvir".

## Pedido atrasado

Pedido não conferido há mais de 24 horas **de expediente** (dá para mudar em Separação › Ajustes) fica atrasado. As horas contam de quando o pedido entrou na separação (chegou numa das situações marcadas no Bling), não da data da venda, e **só no horário de expediente** (03/12/2026): segunda a sexta das 8h às 19h e sábado das 8h às 13h; domingo e fora desse horário não contam. Exemplo: pedido que entra na sexta às 17h tem 2 h na sexta, 5 h no sábado e volta a contar na segunda às 8h. A marca "há 26 h" no pedido também é em horas de expediente.

O atrasado **não abre mais janela** no meio do trabalho: aparece a faixa vermelha fixa no topo da Separação (tocar abre a lista) e "N atrasados" no Início. Com o WMS em segundo plano, o aparelho mostra uma notificação, se permitida em Configurações (o mesmo pedido só avisa de novo depois de 2 horas).

## Reabrir uma separação (admin)

Se algo foi separado errado, o admin pode reabrir o pedido: ele volta para "separando" com as linhas zeradas. O que a separação tirou da quantidade das prateleiras **volta para elas** (02/12/2026): ao separar de novo, bipe as etiquetas como da primeira vez, e o desconto acontece uma vez só (antes descontava duas vezes, e o produto podia sair do endereço sozinho). Produto que tinha acabado na prateleira volta para o mesmo endereço e a mesma posição; se a posição já tem outro produto, a tela avisa para marcar a posição em Endereços. Pedido separado em lote com outros devolve só a parte dele. Se a quantidade da prateleira foi acertada depois (contagem ou Prateleiras), ela não muda.
