# Verificação geral do WMS (01/12/2026)

Pedido do Eduardo: olhar todas as funções, sugerir melhorias, adições e remoções com base no uso diário, e avaliar a tela (uso e visual).

Como foi feito: seis análises separadas (separação, estoque, endereços/comprar/indicadores, administração/app/extensão, uso da tela, visual), cada sugestão conferida depois contra o código e contra as decisões já registradas, e uma última passada procurando o que ninguém tinha olhado. Os números de uso vêm de uma consulta de leitura no banco. Nada foi alterado no WMS.

Limites: a análise foi pelo código e pelas capturas dos testes, não com a equipe usando. Os números cobrem de 17/11 (primeiro pedido no WMS) a 01/12, ou seja, duas semanas.

## Como o WMS está sendo usado (17/11 a 01/12)

| O que | Número |
|---|---|
| Pedidos que entraram na separação | 186 |
| Separados e conferidos pelo WMS | 151 (81%) |
| Saíram por fora do WMS | 32 (13 em 26/11, 7 em 27/11, 9 em 30/11, 3 em 01/12) |
| Pedidos com item confirmado sem endereço | 98 de 186 |
| Endereços criados / com produto guardado | 140 / 11 |
| Quem separa e confere | Rodrigo (89 separados) e Eduardo (62) |
| Tempo do meio entre abrir e terminar a separação | 0,8 minuto |
| Tempo do meio entre entrar na lista e ser conferido | 0,6 hora (1 em cada 10 passa de 19,6 horas) |
| Impressões na bancada | 194 impressas, 2 tiradas da fila; 7 segundos no meio, 25 nos piores |
| Pendências do Concluir ainda abertas | 3 de planilha, 1 de etiqueta, 1 de situação |
| Saídas rápidas | 15; 9 delas deram erro e foram fechadas como "resolvido por fora" |
| Entradas | 2 |
| Contagem do dia | 4 contagens em 2 dias, todas recusadas; a última em 21/11 |
| Recebimento pela nota | nenhum |
| Brindes ligados a produto | nenhum |
| Medidas cadastradas no WMS | nenhuma |

O que isso diz:

1. **A separação e a bancada pegaram.** Oito em cada dez pedidos passam pelo WMS e a impressão é rápida.
2. **A prateleira ainda não protege contra produto trocado.** Só 11 endereços têm produto, e mais da metade dos pedidos teve item confirmado à mão. Separar em menos de um minuto confirma isso: a pessoa pega de memória e toca. O caso do tapete trocado é esse buraco. Guardar os produtos nos endereços e colar as etiquetas vale mais que qualquer função nova.
3. **Contagem, Recebimento e Brindes estão parados.** São três telas inteiras sem uso. Ou entram na rotina (com alguém responsável) ou saem do menu até entrarem.
4. **Saída rápida erra mais do que acerta** (9 de 15). Vale abrir esses nove erros e ver o motivo antes de mexer na tela.
5. **Dias com muitos pedidos saindo por fora** (26/11, 27/11 e 30/11) merecem uma olhada em Indicadores › Uso do WMS: foi transportadora específica, pressa, ou WMS parado?

## Por onde começar

**Corrigir já (defeito confirmado, conserto pequeno)**

- Mesma caixa oferecida para dois pedidos de Shopee/Mercado Livre: a segunda etiqueta nunca sai e ninguém é avisado.
- Pedido separado e não conferido some da tela da Separação depois de 24 horas.
- Produto marcado "recontar" vai para o fim da fila e só volta semanas depois.
- Recebimento não avisa do risco de entrada em dobro com a nota de entrada lançada no Bling.
- Chave que assina o app pode ser recriada sozinha: um celular em quiosque ficaria sem conseguir atualizar.
- Reabrir separação desconta a prateleira duas vezes.
- Funcionário removido continua recebendo aviso de pedido novo, com nome do cliente.

**Ganho no dia a dia**

- Som e vibração no bipe (certo e errado). Hoje não há som em lugar nenhum.
- Erro não some sozinho em 5 segundos, e não fica escondido atrás de janela aberta.
- Conferência: bipar uma vez e informar a quantidade, em vez de um bipe por unidade.
- Separação: tirar o passo "quantidade", que não deixa escolher nada, e no lugar dele pôr "faltou na prateleira".
- Leitor do celular: o bipe valer sem tocar no campo antes; câmera não fechar a cada item.
- Concluir o pedido mostrando o que está fazendo, em vez de até 90 segundos de tela esmaecida.
- Início mostrar bancada parada e pedidos com pendência.

**Remover ou simplificar**

- Extensão do Checkout: o celular já faz tudo o que ela faz. Decidir aposentar, para não manter duas conferências.
- Seis cores de botão por aparelho, animação de abertura de 2 segundos, camadas antigas de estilo.
- Pasta do WMS antigo, busca antiga de pedido no servidor, avisos e manual que apontam para menus que não existem mais.
- Contagem, Recebimento e Brindes: esconder do menu de quem não usa, até entrarem na rotina.

**Visual**

- Números em negrito saem borrados (a fonte não é baixada nesse peso).
- "Feito" é laranja numas telas e verde em outras; sucesso em laranja forte parece alerta.
- No modo escuro, o alerta de bipe errado fica com letra branca sobre vermelho claro.
- Cerca de 40 tamanhos de letra; cantos e sombras sem padrão. Reduzir a uma escala de 6 tamanhos, 3 raios e 2 sombras.

**Adições que valem**

- Comprar: marcar "já pedi", lista compartilhada entre aparelhos e valor estimado.
- Indicadores: pedidos atrasados e tempo até a conferência.
- Sincronizar produtos sozinho e avisar quando o Bling ou o Melhor Envio desconectam.

O detalhe de cada item, com onde está no código, vem abaixo.

## Separação, conferência e bancada

### Mesma caixa com dois pedidos de Shopee/Mercado Livre: a segunda etiqueta nunca sai

Defeito · impacto alto · esforço pequeno · conferido no código

**Hoje:** Quando o mesmo comprador tem dois pedidos em aberto, a conferência pergunta "Mesma caixa?" para qualquer transportadora, e a pessoa é obrigada a responder antes de concluir. Se os dois pedidos são de Shopee ou Mercado Livre (cada um precisa sair com a própria etiqueta) e alguém toca em "Sim", o WMS imprime só a etiqueta do primeiro pedido que tiver, marca os dois como conferidos e não avisa nem cria pendência para o outro. O segundo pacote fica sem etiqueta e ninguém percebe até o marketplace cobrar. Além disso, a pergunta aparece só porque o nome do cliente é igual: dois clientes diferentes com o mesmo nome também caem nela.

**Sugestão:** Não oferecer "mesma caixa" quando algum dos pedidos é de Shopee ou Mercado Livre (ou, nesses casos, imprimir a etiqueta de cada um). Para os demais, comparar também o CPF/CNPJ ou a cidade, não só o nome, para a pergunta não aparecer para homônimos.

Onde: `supabase/functions/wms/core.js:1359-1361 (junta pedidos só por lower(trim(cliente)), sem olhar transportadora); core.js:1414-1415 (etiquetaNaFila para no primeiro pedido que der etiqueta); core.js:1496-1498 (erro/falta de etiqueta do outro pedido não vira aviso nem pendência); web/index.template.html:4031-4032 e 4106 (a pergunta trava o Concluir até responder)`

### Pedido separado e não conferido some da tela da Separação depois de 24 horas

Defeito · impacto alto · esforço pequeno · conferido no código

**Hoje:** O bloco verde "Separados" só traz o que foi separado nas últimas 24 h. Um pedido separado na sexta à tarde e não conferido desaparece da tela principal no sábado: na segunda ele não está em "A separar" nem em "Falta conferir". Só aparece no aviso de atrasados (que não abre para quem está no meio de um pedido) ou dentro de "Todos os separados" com filtro. E quando o aviso de atraso manda "Ver pedidos", a pessoa cai na lista normal, onde nenhum card mostra qual está atrasado nem há quanto tempo espera.

**Sugestão:** Manter no bloco "Separados" todo pedido que ainda falta conferir, sem limite de 24 h (o limite vale só para os já conferidos). Marcar "atrasado · há 30 h" no card e pôr os atrasados no topo; o botão "Ver pedidos" do aviso abrir a lista já filtrada neles.

Onde: `supabase/functions/wms/core.js:1285 (lista só status <> 'SEPARADO' ou separado_em > now() - 1 dia); core.js:1290-1292 (a lista não devolve há quanto tempo o pedido espera); web/index.template.html:3648-3654 (card sem tempo de espera nem marca de atraso); web/index.template.html:2356-2357 ("Ver pedidos" só abre a Separação)`

### Faltou produto na prateleira: a tela não deixa confirmar menos nem registrar a falta

Adição · impacto alto · esforço médio · conferido no código

**Hoje:** No passo da quantidade existem os botões − e +, mas confirmar menos que o pedido é recusado ("Separe tudo antes de confirmar"). Se a prateleira tem 3 e o pedido pede 5, a pessoa fica travada: não consegue registrar o que pegou, não consegue avisar que faltou, e o pedido fica parado no nome dela. O botão − só confunde. (O "não achei / faltou" já estava na análise de 25/11 e continua pendente.)

**Sugestão:** Trocar o − por um botão "Faltou na prateleira": mostra os endereços de reserva do produto, grava o que foi pego, marca o pedido como "esperando produto" na lista (visível para o admin) e põe o produto na contagem do dia. Se não for fazer isso agora, pelo menos tirar o − e o campo de digitar, deixando só o botão "Separei N".

Onde: `web/index.template.html:3839 (campo e botões − / +); web/index.template.html:3896-3897 (confirmar menos que L.qtd é recusado); docs/analises/2026-11-25-revisao-e-concorrentes.md:265-279 (item pendente "Não achei")`

### Fila pela data da venda e atraso em horas corridas (pendente da análise anterior)

Melhoria · impacto alto · esforço médio · conferido no código

**Hoje:** A lista "A separar" continua ordenada pela data da venda e pelo número, não por quem sai primeiro na coleta. O atraso conta horas corridas: pedido que entra sexta às 17h vira "atrasado" no sábado às 17h, e na segunda cedo o aviso abre com uma lista grande de uma vez, o que ensina a equipe a tocar em "Depois". O aviso também não abre para quem está separando ou conferindo, que é justamente quem poderia agir.

**Sugestão:** Contar o atraso só em horas de expediente (a regra de horário já existe na tela da Bancada). Ordenar a fila por horário de coleta da transportadora e depois pelo mais antigo, e mostrar no card "há 5 h · coleta 16:00". Em vez de janela que interrompe, deixar uma faixa fixa no topo da Separação com os atrasados.

Onde: `supabase/functions/wms/core.js:1285-1286 (ordem por data da venda e número); core.js:1275-1279 (atraso = now() - criado_em, sem expediente); web/index.template.html:2339 (aviso não abre nas telas 'pedido' e 'conferir'); docs/analises/2026-11-25-revisao-e-concorrentes.md:188-198 (item pendente)`

### Nota e etiqueta só são checadas no Concluir, com a caixa já fechada (pendente da análise anterior)

Melhoria · impacto alto · esforço médio · conferido no código

**Hoje:** Só depois de bipar tudo e tocar em Concluir o WMS vai ao Bling buscar a nota, o XML, mudar a situação e pedir a etiqueta, uma consulta atrás da outra (cada uma com pausa obrigatória). A pessoa espera alguns segundos em todo pedido e, se a nota ainda não foi autorizada ou a etiqueta não existe, descobre com o pacote pronto na mão; vira pendência para resolver depois.

**Sugestão:** Quando o pedido vira "separado" (ou ao abrir a conferência), buscar a nota em segundo plano e guardar os dados da DANFE. Mostrar no topo da conferência "sem nota no Bling" ou "nota ainda não autorizada" antes de a pessoa começar a bipar. No Concluir, usar o que já foi guardado.

Onde: `supabase/functions/wms/core.js:1490 (nota de cada pedido buscada dentro do Concluir); core.js:1609-1619 (três consultas ao Bling por nota); core.js:1491-1493 (situação e etiqueta em seguida, na mesma espera); docs/analises/2026-11-25-revisao-e-concorrentes.md:200-204 (item pendente)`

### Conferência na bancada: um bipe por unidade, mesmo em pedido de 20 iguais

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** Cada bipe soma só 1. Lojista que compra 10 ou 20 unidades do mesmo produto obriga a pessoa a bipar 10 ou 20 vezes. O único atalho é tocar na bolinha "conferir à mão", que abre uma janela de confirmação e marca tudo sem bipar nada, ou seja, o caminho rápido é justamente o que não confere o produto.

**Sugestão:** Depois do primeiro bipe de um item com quantidade maior que 3, mostrar um campo "quantas tem?" já preenchido com o total (ou aceitar digitar "10" + Enter logo depois do bipe). Assim o produto é conferido pelo código e a quantidade é contada uma vez só.

Onde: `web/index.template.html:4115 (CONF.lidos soma Math.min(1, ...) por bipe); web/index.template.html:4125-4128 (bolinha "Conferir à mão" marca a quantidade inteira sem código de barras)`

### Lote já vem com todos os pedidos marcados, mas acima de 40 dá erro só no final

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Ao tocar em "Separar vários pedidos juntos", a tela marca sozinha todos os pedidos abertos (e "Marcar todos" faz o mesmo). Com mais de 40 pedidos na fila (segunda de manhã, por exemplo), a pessoa toca em "Separar juntos" e recebe "No máximo 40 pedidos por lote". Aí precisa desmarcar na mão, um por um, sem saber quantos tirar. Um lote de 40 pedidos também não cabe num carrinho.

**Sugestão:** Começar o lote com um número que cabe numa viagem (ex.: os 10 ou 15 mais antigos, ajustável), mostrar "12 de 40 no máximo" na barra de baixo e impedir marcar além do limite em vez de dar erro depois. Opcional: sugerir o lote por transportadora com coleta mais cedo.

Onde: `web/index.template.html:3644 (seleção inicial = todos os abertos); web/index.template.html:3773 ("Marcar todos"); web/index.template.html:3777-3780 (erro só ao confirmar); supabase/functions/wms/core.js:2334 (limite de 40 no servidor)`

### Abrir um pedido só para olhar já deixa ele "em andamento" no seu nome, sem como soltar

Melhoria · impacto médio · esforço pequeno · conferido em parte

**Hoje:** Tocar no card muda o pedido para "separando" com o nome de quem abriu, mesmo que a pessoa só tenha olhado e voltado. No lote é pior: abrir um lote e desistir deixa todos os pedidos marcados com o seu nome. Não existe "largar o pedido". O contador "em andamento" fica inflado e os colegas evitam pedidos que na verdade estão parados. Do outro lado, abrir um pedido que outra pessoa está separando de verdade não dá aviso nenhum: duas pessoas podem ir à mesma prateleira.

**Sugestão:** Só marcar "separando" quando o primeiro item for confirmado (ou voltar para "a separar" se a pessoa sair sem separar nada). Ao abrir um pedido que está com outra pessoa e já tem item separado, perguntar "Fulano está separando (2 de 5). Assumir?".

**Ressalva da conferência:** Verdade: abrirSeparacao (core.js:2218) e abrirLote (2356) passam ABERTO para SEPARANDO só de abrir, e não existe ação de soltar (procurei na tela). Mas a parte 'sem aviso nenhum' está exagerada: o card já mostra o nome de quem está separando e 'X de Y itens' com barrinha (3636, 3653); o que falta é a pergunta na hora de abrir. Atenção ao mexer: iniciado_em é usado nos Indicadores (tempo médio e reconhecer o lote pelo mesmo início). Manter a sugestão (só virar 'separando' no primeiro item, ou voltar a 'a separar' se sair sem separar nada; perguntar antes de assumir pedido de outro com item já separado), mas dizer que hoje o card já mostra quem está com o pedido; o que falta é o aviso ao abrir e o jeito de soltar. Cuidar para o iniciado_em continuar valendo para o tempo médio e para o lote.

Onde: `supabase/functions/wms/core.js:2218 (abrirSeparacao muda ABERTO para SEPARANDO só de abrir); core.js:2356 (abrirLote faz o mesmo em todos os pedidos); web/index.template.html:3782-3785 (toque no card abre direto, sem aviso de quem está separando); web/index.template.html:3657 e 3708 (contador "em andamento" conta esses pedidos)`

### Reabrir separação desconta a prateleira duas vezes (pendente da análise anterior)

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Quando o admin reabre um pedido já separado, os itens voltam a "não separados", mas a quantidade que tinha sido descontada de cada prateleira não volta. Ao separar de novo, desconta outra vez; se chegar a zero, o produto sai do endereço sozinho e passa a aparecer como "sem endereço". A janela de confirmação não fala nada disso.

**Sugestão:** Ao reabrir, perguntar "Os produtos voltaram para a prateleira?". Se sim, devolver as quantidades aos endereços de onde saíram (o histórico por endereço já guarda de onde saiu cada um). Se não (os produtos continuam na bancada), reabrir sem descontar de novo.

Onde: `supabase/functions/wms/core.js:2409-2413 (reabrirSeparacao zera 'lidos' e não mexe em produto_enderecos); core.js:2259-2273 (cada separação desconta e, zerando, tira o produto do endereço); web/index.template.html:3914-3916 (texto da confirmação não avisa)`

### Tela de "Pedido conferido" mostra visto verde para coisas que o WMS não fez

Visual · impacto médio · esforço pequeno · conferido no código

**Hoje:** A lista do que foi feito no Concluir mostra "Planilha: PEDIDO PRONTO" com visto verde sempre que não houve erro, inclusive em pedido de Shopee e Mercado Livre (que o WMS pula de propósito) e quando a planilha nem está configurada. O mesmo vale para "Situação no Bling: mudou para conferido" quando nenhuma situação foi escolhida em Ajustes. A pessoa aprende a confiar num visto que às vezes não quer dizer nada, e um problema de configuração passa despercebido.

**Sugestão:** O servidor devolver, para cada passo, um de três estados: feito, não se aplica (com o motivo: "Shopee não fica na planilha", "situação não escolhida em Ajustes") ou falhou. A tela mostra o "não se aplica" em cinza, como já faz com "sem brinde".

Onde: `web/index.template.html:4049 e 4052 (visto verde sempre que não há aviso); supabase/functions/wms/core.js:1508 (Shopee/ML: passo da planilha é pulado sem informar a tela); core.js:1445-1447 (planilha não configurada devolve vazio = "certo"); core.js:1409 (sem SIT_CONFERIDO nada é feito no Bling)`

### Brinde é procurado na planilha também para Shopee e Mercado Livre

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** Toda conferência consulta a planilha PEDIDOS pelo nome do cliente e o botão Concluir fica desligado enquanto a consulta não volta. Pedidos de Shopee e Mercado Livre não ficam na planilha, então a espera é à toa. Se a planilha estiver lenta ou fora do ar, a pessoa ainda precisa tocar em "Conferi o brinde por fora" em cada pedido de marketplace. E como a busca é só pelo nome, um comprador da Shopee com o mesmo nome de um lojista da planilha recebe o brinde do outro (e o WMS dá baixa nele).

**Sugestão:** Não consultar a planilha quando o pedido é de Shopee ou Mercado Livre (a mesma regra que o Concluir já usa para não marcar PEDIDO PRONTO) e mostrar direto "Marketplace: sem brinde da planilha".

Onde: `supabase/functions/wms/core.js:1385-1391 (brindeDoPedido consulta a planilha para qualquer pedido, só pelo nome); core.js:1404 (regra semPlanilha já existe, mas só é usada no Concluir); web/index.template.html:4025-4027 e 4034 (Concluir só libera depois da resposta da planilha)`

### Não dá para achar um pedido pelo número na lista "A separar"; a busca antiga ficou morta no servidor

Remoção · impacto médio · esforço pequeno · conferido no código

**Hoje:** Com dezenas de pedidos abertos, para achar o #1234 (cliente ligou, pedido urgente, caixa na mão) a pessoa precisa rolar a lista. A busca por número/cliente só existe dentro de "Todos os separados". O "Bipar o pedido" foi retirado da tela, mas a função dele continua no servidor sem ninguém chamar, com uma mensagem que manda tocar em "Atualizar do Bling", botão que não existe mais nessa tela.

**Sugestão:** Pôr um campo "Pedido ou cliente" no topo de "A separar" que filtra os cards na hora (os dados já estão na tela; aceita também o leitor). Apagar a função antiga do servidor ou religá-la a esse campo com a mensagem corrigida ("a lista se atualiza sozinha a cada 2 minutos").

Onde: `web/index.template.html:3707-3719 (tela da Separação sem campo de busca; só filtro de transportadora); web/index.template.html:3581 (busca existe só no diálogo de separados); supabase/functions/wms/core.js:1368-1374 e 2728 (acharPedido ainda publicado; nenhuma chamada na tela; mensagem cita "Atualizar do Bling")`

### Notificação de pedido novo: tocar nela não abre o pedido, e ela continua tocando a qualquer hora

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** O aviso "Pedido novo #1234" já carrega o pedido certo, mas ao tocar o app só abre a lista da Separação; a pessoa precisa procurar o pedido de novo. Além disso, o aviso continua saindo com som a cada pedido, de madrugada e no domingo, para todo celular registrado (pendente da análise de 25/11), o que leva a equipe a silenciar o app.

**Sugestão:** Ao tocar na notificação de um pedido só, abrir direto esse pedido. Fora do expediente (mesma regra de horário que a Bancada já usa) não mandar som: juntar tudo num aviso só na abertura ("14 pedidos chegaram desde ontem").

Onde: `web/index.template.html:2375 (ao tocar, vai para a tela 'separar' e ignora o pedidoId); supabase/functions/wms/core.js:1913 (o pedidoId é enviado); core.js:1868-1879 (avisarNovos não olha dia nem hora); web/index.template.html:4348 (a regra de expediente já existe para a Bancada)`

### Tela Bancada mostra só as últimas 30 impressões, sem busca

Melhoria · impacto baixo · esforço pequeno · conferido no código

**Hoje:** O título diz "Etiquetas das últimas 12 horas", mas a lista traz no máximo 30 linhas, e cada pedido ocupa duas (etiqueta e DANFE). Num dia de 100 pedidos, o PC mostra só os últimos 15 pedidos. Para reimprimir uma etiqueta de mais cedo (rasgou, saiu torta), quem está no PC não acha o pedido ali e precisa pegar o celular, abrir "Todos os separados", achar o pedido e mandar imprimir de novo.

**Sugestão:** Juntar etiqueta e DANFE do mesmo pedido numa linha só, com um "Imprimir de novo" para as duas, e pôr um campo "número do pedido" na tela Bancada que busca nas impressões do dia.

Onde: `supabase/functions/wms/core.js:2111-2112 (limit 30, 12 horas); web/index.template.html:4294-4295 (uma linha por impressão, sem busca; título "últimas 12 horas")`

## Estoque: saída, entrada, contagem, aprovações, recebimento

### Aprovar contagem ainda é no escuro: falta a observação, a origem e o valor

Melhoria · impacto alto · esforço pequeno · conferido em parte

**Hoje:** O card da contagem mostra só "No Bling / Contado / Ajuste". O que a pessoa escreveu na observação não chega ao admin, nem o aviso de que veio de "Corrigir quantidade" da aba Produtos (e não da contagem do dia). O valor em reais da diferença é calculado, mas não aparece. Isso já estava na análise de 25/11 (item 4) e continua pendente. O admin acaba recusando ou aprovando sem saber o contexto.

**Sugestão:** Mostrar no card: a observação de quem contou, a etiqueta "Contagem do dia" ou "Correção em Produtos", a diferença em R$ e a última contagem do mesmo produto. Aproveitar para confirmar com vocês a dúvida antiga: se pedido já separado e ainda não baixado no Bling gera "falta" falsa; se gerar, mostrar "em pedidos separados: N" ao lado.

**Ressalva da conferência:** Observação e origem: confirmado. pendentes() (2575-2576) não traz obs; o card (5877-5879) mostra só No Bling / Contado / Ajuste; a origem 'Correção pela aba Produtos' fica só na observação (1860). Mas mostrar a diferença em R$ bate de frente com a decisão 0005: 'Limites e valores em reais saíram da contagem e da aprovação'. O CLAUDE.md (regra 2) ainda cita a aprovação da contagem como exemplo de tela com valor, ou seja, os dois documentos se contradizem. Mostrar no card a observação, a origem (Contagem do dia ou Correção em Produtos) e a última contagem do produto. O valor em R$ só entra se o Danilo/Eduardo decidirem voltar atrás na decisão 0005 (novo registro de decisão); apresentar como pergunta, não como sugestão pronta. Manter a dúvida sobre pedido separado e ainda não baixado no Bling como item a confirmar.

Onde: `core.js:2575-2576 (a lista de pendentes não traz a observação da contagem; traz valorDif) · index.template.html:5877-5879 (card sem observação, origem e valor) · core.js:1860 (a origem "Correção pela aba Produtos" fica só na observação) · core.js:2555-2556 (compara só com o saldo físico do Bling)`

### Produto marcado "recontar" vai para o fim da fila

Defeito · impacto alto · esforço pequeno · conferido no código

**Hoje:** Quando o admin pede recontagem, o produto só pode ser recontado no mesmo dia (se ainda estiver na lista de hoje). No dia seguinte ele some: a data da última contagem já foi gravada na primeira tentativa, então ele volta só depois de todos os outros, semanas depois. Correção feita pela aba Produtos e recusada nem aparece na lista do dia. Era o item 3 da análise de 25/11 (caso da Estufa UV) e segue igual.

**Sugestão:** Ao marcar "recontar", o produto entra no topo da lista do dia seguinte com a marca "Recontagem" e o motivo do admin, e fica lá até ser contado de novo.

Onde: `core.js:2564 (grava a data da contagem ao registrar) · core.js:2647 (recusar não devolve o produto à fila) · core.js:2502 (ordem só pela data da última contagem) · index.template.html:3182 (recontar só pela lista do dia)`

### Recebimento não avisa do risco de entrada em dobro com a nota de entrada do Bling

Defeito · impacto alto · esforço pequeno · conferido no código

**Hoje:** A Entrada rápida avisa em destaque: "Se esta compra já foi lançada no Bling por nota de entrada, não lance de novo aqui". O Recebimento, que lança a nota inteira de uma vez, não tem esse aviso nem pergunta nada: a confirmação só lista as quantidades. Se o financeiro já lançou a nota de entrada no Bling com estoque, entra tudo em dobro. Pendente da análise de 25/11 (item 5).

**Sugestão:** Na confirmação de "Dar entrada no Bling", perguntar: "O Bling já deu entrada no estoque por esta nota?" com duas respostas: "Não, lançar agora" e "Sim, só conferi e guardei" (fecha a nota sem lançar nada).

Onde: `index.template.html:4449-4451 (confirmação sem aviso) · index.template.html:2793 (aviso que existe só na Entrada) · core.js:2083 (sempre lança a entrada)`

### "Recontar" e "Recusar" agem com um toque, sem confirmar e sem motivo

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** "Aprovar" abre uma confirmação, mas "Recontar" (contagem) e "Recusar" (saída ou entrada de operador) agem na hora, e os dois botões ficam lado a lado. Um toque errado descarta o lançamento do operador, sem desfazer. O operador vê só "recusado", sem saber por quê. O manual diz que dá para escrever uma observação ao recusar, mas a tela não tem esse campo (o servidor já aceita).

**Sugestão:** Ao tocar em Recusar/Recontar, abrir uma janelinha com 3 motivos prontos ("conte de novo", "já foi lançado de outro jeito", "quantidade errada") e um campo livre. Mostrar esse motivo para o operador no histórico dele.

Onde: `index.template.html:5938 (recusa direto, sem confirmar) e 5921 (envia só id e aprovar, nunca a observação) · core.js:2582 e 2647 (servidor já grava d.obs) · docs/manual/04-contagem-e-aprovacoes.md:28 ("ou com a observação que você escrever")`

### Quem tem a permissão de aprovar consegue aprovar o próprio lançamento

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** A regra é: saída de operador sempre passa por outra pessoa (decisão 0017). Mas se o operador tiver a permissão "Aprovações", ele lança a saída (ou a contagem com diferença) e ele mesmo aprova em seguida. O WMS não confere se quem aprova é a mesma pessoa que pediu.

**Sugestão:** Bloquear a aprovação do próprio lançamento para quem não é admin, com a mensagem "Outra pessoa precisa aprovar o que você lançou". Na tela, o card próprio aparece sem os botões, com "esperando outro aprovador".

Onde: `core.js:2744 (decidir liberado pela permissão aprov) · core.js:2579-2590 e 2632-2645 (não compara quem aprova com quem lançou) · core.js:923 (saída de operador sempre pendente)`

### Digitou errado na contagem? Não dá para contar de novo enquanto está em aprovação

Melhoria · impacto médio · esforço pequeno · conferido em parte

**Hoje:** Se a pessoa digita 5 em vez de 50 e confirma, a contagem vai para Aprovações e a tela trava: "Essa contagem está em aprovação: espere o administrador decidir". Ela precisa chamar o admin para recusar. O curioso é que o servidor já aceita uma contagem nova substituindo a pendente (é assim que funciona pela aba Produtos).

**Sugestão:** Na tela do resultado e na linha "em aprovação", pôr o botão "Contei errado, contar de novo". A contagem nova substitui a anterior, como o servidor já faz.

**Ressalva da conferência:** A evidência confere: 3182 bloqueia o toque em contagem PENDENTE e o servidor já substitui a pendente (2559-2560). Mas a sugestão, do jeito que está, fura a contagem cega: logo depois de confirmar, a tela mostra o saldo do Bling (3256); com 'contar de novo' liberado, a pessoa pode redigitar o número do Bling, a contagem 'bate' (status OK) e nunca chega às Aprovações. Hoje esse furo já existe pela aba Produtos (Corrigir quantidade substitui a pendente). Liberar o 'Contei errado, contar de novo' só junto com esconder os números do resultado para quem não tem 'Ver o saldo do Bling' (achado da recontagem cega), ou registrar no card de Aprovações que a contagem foi refeita e qual era o número anterior, para o admin ver.

Onde: `index.template.html:3182 (bloqueia o toque em contagem pendente) · core.js:2559-2560 (contagem nova já substitui a pendente)`

### Recontagem deixa de ser cega: o saldo do Bling aparece logo depois de confirmar

Melhoria · impacto médio · esforço pequeno · conferido em parte

**Hoje:** Depois de confirmar, a tela mostra "Bling / Contado / Diferença" para qualquer pessoa. Se o admin manda recontar, quem conta já sabe o número do Bling e pode simplesmente digitar esse número para "bater". Na aba Produtos a mensagem já sai sem números para quem não vê saldo; na contagem do dia, não.

**Sugestão:** Para quem não tem a permissão "Ver o saldo do Bling", mostrar só "Bateu" ou "Diferença enviada para aprovação", sem os números (igual à aba Produtos). O admin continua vendo tudo.

**Ressalva da conferência:** A evidência confere: registrarContagem devolve saldoBling e diferença para todos (2572), a tela mostra os três números (3256) e na aba Produtos quem não vê saldo recebe a mensagem sem números (5549); o histórico de contagens também esconde. Porém mostrar o saldo depois de confirmar é comportamento decidido e documentado: decisão 0005, regra 5 do CLAUDE.md, manual 04 (linha 10) e o próprio texto da tela (3173). A sugestão muda essa regra, embora siga o espírito da decisão 0015 (saldo só com permissão). Apresentar como decisão a tomar: 'quem não tem a permissão Ver o saldo deve ver o saldo do Bling depois de contar?'. Se sim, novo registro de decisão ajustando a 0005, e atualizar o manual 04, a regra 5 do CLAUDE.md e o texto 'o saldo do Bling só aparece depois que você confirma'. O servidor também precisa deixar de devolver os números (hoje esconder só na tela não basta).

Onde: `core.js:2572 (devolve saldoBling e diferença para todos) · index.template.html:3256 (mostra os três números) · index.template.html:5549 (em Produtos, quem não vê saldo recebe a mensagem sem números)`

### Acertar saldo não vale como contagem e não pede motivo

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** Quando o admin confere um produto e acerta o saldo direto, o WMS não registra que ele foi conferido: o produto continua na fila da contagem como se nunca tivesse sido contado, e a equipe conta de novo dias depois. Além disso, o acerto muda o estoque oficial na hora, sem aprovação, e a observação é opcional: depois não dá para saber por que o saldo mudou. (Primeira parte já estava na análise de 25/11, item 8.)

**Sugestão:** O acerto passa a marcar o produto como contado hoje. Pedir um motivo curto em botões (inventário, avaria achada, erro de lançamento, outro), como já existe na Entrada e na Saída.

Onde: `core.js:1000-1018 (acerto não atualiza a data da última contagem; só 2564 atualiza) · index.template.html:2752 ("Observação (opcional)")`

### Entrega parcial: a nota fecha com item não contado e não dá para continuar

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Se parte da mercadoria ainda não chegou (item com 0 contado), ao dar entrada o WMS avisa que "item com 0 não entra", mas fecha a nota como concluída. Quando o resto chega, não dá mais para contar nessa nota, e escolher o mesmo XML de novo só reabre a nota fechada. O resto precisa entrar à mão pela Entrada rápida, sem conferência e sem guardar no endereço.

**Sugestão:** Com item faltando, oferecer duas saídas claras: "Dar entrada do que chegou e deixar a nota aberta" ou "Fechar a nota com falta". Nota aberta aparece na lista como "Falta chegar N itens".

Onde: `core.js:2095 (conclui se cada item foi lançado OU tem 0 contado) · core.js:2001 (nota concluída não aceita mais contagem) · core.js:1951-1952 (mesmo XML devolve a nota existente) · index.template.html:4451 (aviso não diz que a nota fecha)`

### Guardar no Recebimento grava a prateleira sugerida mesmo sem bipar

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** A janela de guardar diz "Bipe a etiqueta da prateleira onde você guardou", mas se a pessoa só toca em "Guardar" com o campo vazio, o WMS grava a prateleira sugerida. Se ela pôs o produto em outro lugar (a sugerida estava ocupada, por exemplo), o endereço fica errado e a separação manda buscar no lugar errado. Na separação, guardar exige o bipe.

**Sugestão:** Exigir o bipe (ou digitar o endereço) para guardar. Se a pessoa quiser usar a sugestão, um botão separado "Guardei em R1-LA-P2-3" deixa a escolha explícita.

Onde: `index.template.html:4444 (campo vazio usa a sugestão) e 4439-4441 (texto pede o bipe)`

### Saída rápida já abre com o motivo da última vez marcado

Melhoria · impacto médio · esforço pequeno · conferido em parte

**Hoje:** O celular lembra o último motivo de saída e já deixa marcado na próxima. Quem lançou "Perda / quebra" ontem e hoje tira um item para demonstração pode confirmar sem trocar. O relatório de saídas por motivo (Indicadores) fica errado sem ninguém perceber. Na Entrada o motivo começa vazio, como deveria.

**Sugestão:** Começar sempre sem motivo marcado, igual à Entrada. É um toque a mais, mas obriga a escolha certa em algo que mexe no estoque oficial.

**Ressalva da conferência:** Confere que o motivo é guardado e reaplicado (3076, 3115) e que na Entrada começa vazio (2701). Mas o risco está maior do que é: antes de enviar, a confirmação mostra o motivo escolhido (3128), e a saída de operador ainda passa por Aprovações com o motivo no card (5882). Erro de motivo é possível, não silencioso. Manter a sugestão (começar sem motivo marcado), com impacto baixo: o motivo já aparece na confirmação e, para operador, em Aprovações. O ganho real é para o admin, que lança direto.

Onde: `index.template.html:3076 e 3115 (guarda e reaplica wms_motivo) · index.template.html:2701 (na Entrada começa vazio)`

### O X de erro promete "tentar de novo em Aprovações" e "nada mudou" quando nem sempre é verdade

Defeito · impacto baixo · esforço pequeno · conferido no código

**Hoje:** Tocar no X de um lançamento com erro sempre diz "Nada mudou no estoque. Você pode tentar de novo em Aprovações › Erros para resolver". Mas essa lista só tem saída e entrada rápidas: erro de acerto de saldo, de brinde do Checkout e de entrada do Recebimento não aparece lá, e o admin procura em vão. E quando o erro é do tipo incerto (o Bling caiu no meio ou um kit ficou pela metade), o estoque pode ter mudado sim.

**Sugestão:** Ajustar o texto pelo caso: acerto → "refaça em Entrada e saldo"; brinde → "lance pela Saída rápida"; recebimento → "abra a nota e tente de novo"; erro incerto → "o Bling pode ter lançado: confira o saldo antes de repetir".

Onde: `index.template.html:3063 (texto fixo) e 3069-3071 (o mesmo X é usado para brinde e acerto) · core.js:2604-2605 (lista só SAIDA/ENTRADA sem chave e fora do Recebimento) · core.js:2611 e 2616 (erro incerto)`

### Aba Produtos: sobra de tela de kit que nunca aparece, e saldo somando todos os depósitos

Remoção · impacto baixo · esforço pequeno · conferido em parte

**Hoje:** A lista de Produtos tira os kits logo no começo, mas o resto continua preparado para eles: a marca "kit", o "dá para montar" e o cartão "Kit: abra o componente" nunca aparecem. Isso confunde quem mantém e o CLAUDE.md ainda descreve esse comportamento. Outro detalhe: a quantidade mostrada na lista soma todos os depósitos do Bling, mas a correção de quantidade compara com o depósito do WMS; se houver saldo em outro depósito, a pessoa vê um número e a diferença é calculada sobre outro.

**Sugestão:** Remover a parte de kit da aba Produtos (ou voltar a listar os kits, se vocês sentem falta) e atualizar o texto do CLAUDE.md. Mostrar na lista o saldo do depósito do WMS, o mesmo que a contagem usa; se houver saldo em outro depósito, mostrar à parte.

**Ressalva da conferência:** Primeira parte confirmada: listarProdutos filtra os kits (1828), o cálculo de kit (1838-1842) nunca roda e as partes de kit da tela (5494, 5516, 5519, 5523-5524) nunca aparecem; o CLAUDE.md (17c) ainda descreve o kit na lista. Segunda parte: a diferença existe (1833 usa saldoFisicoTotal; a contagem usa o depósito do WMS, 2533-2534), mas o saldo total é escolha documentada: o comentário em core.js:1824 diz 'saldo físico total, como a lista do Bling' e a regra 17c diz o mesmo. Só vira problema se houver saldo em outro depósito. Remover a sobra de kit da aba Produtos e corrigir o texto 17c do CLAUDE.md (não sugerir 'voltar a listar os kits': caixa e filme como um item só é a decisão 0014). Sobre o saldo: apresentar como pergunta ('vocês usam mais de um depósito no Bling?'); se sim, mostrar o saldo do depósito do WMS e o dos outros à parte, com registro de decisão; se não, não há o que mudar.

Onde: `core.js:1828 (filtra os kits) e 1838-1842 (cálculo de kit que nunca roda) · index.template.html:5494, 5516, 5519, 5523-5524 (telas de kit) · core.js:1833 (saldoFisicoTotal) contra core.js:2533-2534 (contagem usa o depósito do WMS)`

### Manual da contagem aponta para um menu que não existe mais

Defeito · impacto baixo · esforço pequeno · conferido no código

**Hoje:** O manual diz que a quantidade de produtos por dia muda em "Administração › Regras". Esse menu saiu em 24/11: hoje é a engrenagem "Ajustes" da própria Contagem do dia. Quem segue o manual não acha.

**Sugestão:** Corrigir a frase para "Contagem do dia › Ajustes (engrenagem)" e, junto, a frase sobre escrever observação ao recusar (ver o achado do Recusar).

Onde: `docs/manual/04-contagem-e-aprovacoes.md:5 ("Administração › Regras") e :28`

## Endereços, Comprar e Indicadores

### Guardar o 2º produto sem escolher a posição passa calado e trava a separação depois

Melhoria · impacto alto · esforço pequeno · conferido em parte

**Hoje:** Ao guardar um produto numa prateleira que já tem outro, a escolha "Em que parte" começa em "Inteira" e o WMS aceita. Não há limite: dá para pôr 3 produtos num endereço de 2 posições ou 9 num de 8. O problema só aparece na hora de separar: a tela recusa com "Essa prateleira tem mais de um produto: marque a posição de X em Endereços", e a pessoa precisa sair do pedido para arrumar o cadastro.

**Sugestão:** Ao guardar em prateleira que já tem produto: dar sozinho a primeira posição livre (e a posição A para quem já estava lá sem letra), mostrar "Guardado em R3-LA-P2-2C" e lembrar de colar/usar a etiqueta C. Se todas as posições estão ocupadas, recusar na hora com "prateleira cheia: aumente as posições ou escolha outra" (a separação já faz essa conferência quando guarda).

**Ressalva da conferência:** A evidência confere: vincularEndereco (core.js:698-720) não confere quantos produtos há nem dá posição; a separação recusa com 'marque a posição' (2234-2235); a conferência de cheia/posição só existe em guardarNaSeparacao (2284-2288). Mas não é tão 'calado': a tela de Prateleiras mostra a linha 'Sem posição marcada', os espaços 'Livre: guardar aqui' já escolhem a posição, bipar a etiqueta com letra já grava a posição (core.js:718) e, no endereço de 2 posições, marcar um produto já ajusta o outro sozinho (790-792). O ponto fraco da sugestão: a letra corresponde a um lugar físico (A = 1ª parte do caminho). Dar a letra sozinho, inclusive 'A' para quem já estava lá, pode gravar uma posição que não é a real, e a separação passaria a mandar pegar e bipar o lugar errado. Em vez de atribuir a letra automaticamente: ao guardar em prateleira que já tem produto, exigir a escolha da posição (mostrar só as livres) e, se quem já estava lá não tem letra, perguntar a dele também (como o 3D já faz no caso de 2 produtos). Manter a recusa na hora quando todas as posições estão ocupadas.

Onde: `core.js:698-720 ('vincularEndereco' não confere quantos produtos o endereço já tem nem dá posição); core.js:2234-2235 (erro na separação quando falta posição); core.js:2284-2288 (a conferência de cheia/posição livre existe só em 'guardarNaSeparacao'); index.template.html:4570 e 4611 (guarda com 'E.posicao || ''').`

### Curva ABC e "perto/longe" ainda usam só os pedidos separados pelo WMS

Melhoria · impacto alto · esforço médio · conferido no código

**Hoje:** A curva ABC (quais produtos mais saem e se estão perto da entrada) conta só o que foi separado pelo WMS no período; a própria tela avisa que "pedido que saiu por fora não entra". Enquanto parte dos pedidos sai por fora, a classe A fica distorcida e não serve para decidir onde guardar. Já era pendência da análise de 25/11, mas agora o WMS guarda 12 meses de vendas do Bling para o Comprar e a ABC não aproveita. Além disso "perto" é "até a P2, nível 1 ou 2" em qualquer rua, sem considerar que a bancada fica na Rua 3.

**Sugestão:** Montar a ABC pelas vendas do Bling já guardadas (12 meses ou o período escolhido, sem cancelados, com caixa e kit virando o produto de verdade, como o Comprar faz). Medir "perto" pela distância da bancada. Acrescentar a lista "Trocar de lugar": produtos A longe, com a prateleira livre mais perto sugerida.

Onde: `core.js:579 e 602-616 (a ABC sai de 'separacoes' com status SEPARADO; 'aLonge = prof > 2 || nivel > 2'); core.js:1752-1761 (as vendas de 12 meses já são lidas para o ritmo); index.template.html:5761 (aviso na tela).`

### Comprar ainda sem "já pedi", lista compartilhada e valor estimado

Adição · impacto alto · esforço médio · conferido no código

**Hoje:** Continua pendente da análise de 25/11: os produtos marcados ficam só no aparelho (o que o Danilo marca no PC o Eduardo não vê no celular) e, depois de mandar a lista ao fornecedor, o produto segue vermelho até alguém criar o pedido de compra no Bling, com risco de pedir duas vezes. Também não existe ideia do tamanho da compra em dinheiro, que é o que o dono precisa para decidir o que cabe no pedido.

**Sugestão:** Guardar a lista de compra no WMS (rascunho, enviado em tal data, recebido) e contar o "enviado" como a caminho provisório, com a etiqueta "pedido em dd/mm". Mostrar o total estimado da lista marcada pelo custo do Bling, só na tela (nunca lançado no Bling, como manda a regra 2).

Onde: `index.template.html:5310-5311 (marcados em 'wms_cmp_sel', no aparelho) e 5462-5470 (copiar não registra nada); core.js:1783-1791 (a sugestão só conhece saldo e pedidos de compra do Bling); core.js:1800-1805 (não traz custo).`

### 3D mostra como vazia a prateleira de 3+ posições quando o produto não tem posição marcada

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Num endereço com 3 a 8 posições, o 3D só acende a fatia de quem tem letra marcada. Se o produto foi guardado como "Inteira" ou sem escolher posição (pelo "Já guardei" do Sem endereço, pelo Recebimento ou por Prateleiras), o 3D desenha a prateleira inteira sem caixa, como se estivesse vazia, enquanto a planta mostra a mesma prateleira como ocupada. Quem olha o 3D para achar lugar livre pode guardar outro produto ali.

**Sugestão:** No 3D, quando o endereço tem produto sem posição marcada, acender a prateleira toda em tom mais fraco (como já é feito no endereço de 2 posições) e avisar no painel "N produto(s) sem posição marcada". Melhor ainda junto com o achado da posição automática, que acaba com o produto sem posição.

Onde: `web/index.template.html:5003-5009 — com np>2 a regra é 'tem = marcada || (n > met.length && n > 1 && np === 2)': fora do caso de 2 posições só acende a letra marcada. core.js:539-540 manda 'produtos' (contagem) e 'metades' (só as letras marcadas). A planta usa 'n.produtos' (index.template.html:4696).`

### No celular, o desenho da prateleira com 3 a 8 posições quebra em linhas de 4 e deixa de ser "como você vê de frente"

Visual · impacto médio · esforço pequeno · conferido no código

**Hoje:** A tela diz "Como você vê de frente", mas no celular as posições são desenhadas em linhas de 4. Com 8 posições viram duas fileiras, parecendo dois níveis. Com 5, 6 ou 7 a última fileira fica incompleta e, no lado LB (onde a ordem é invertida), a posição A, que na vida real é a da ponta direita, aparece sozinha à esquerda na segunda linha. Com 3 posições sobra um quarto vazio sem nome à direita. É fácil guardar ou pegar na posição errada.

**Sugestão:** Desenhar sempre uma fileira só, com o número de colunas igual ao número de posições (no celular, com as casas mais estreitas mostrando só a letra e a quantidade, e o nome no detalhe ao tocar), ou permitir rolar para o lado. No computador já é assim.

Onde: `index.template.html:575 ('.pt-desenho.muitas{grid-template-columns:repeat(4,...)}') e 580 (só a partir de 900 px usa '--npos'); a ordem invertida do LB em 4584-4589; a frase em 4607.`

### A sugestão "livre e mais perto" começa pela Rua 1 (a bancada fica na Rua 3) e ignora posições livres

Melhoria · impacto médio · esforço médio · conferido no código

**Hoje:** A lista Sem endereço oferece para cada produto a prateleira "livre e mais perto" com o botão "Já guardei". Só que "mais perto" é a primeira vazia na ordem Rua 1, Rua 2…, e a bancada fica na entrada da Rua 3. Também só conta prateleira totalmente vazia: uma prateleira de 8 posições com 1 produto nunca é sugerida, e quando todas têm pelo menos um produto a tela diz "Nenhuma prateleira vazia agora" mesmo com posições sobrando. Produto que sai muito e produto que sai uma vez por mês recebem a mesma sugestão.

**Sugestão:** Ordenar as prateleiras livres pela distância da bancada (mesma conta da rota da separação), oferecer primeiro aos produtos que mais vendem (a tabela de vendas de 12 meses já existe) e, depois das vazias, oferecer posições livres de prateleiras divididas, já com a letra ("R3-LA-P1-2C").

Onde: `core.js:527 ('ORDEM_END = 'e.rua, e.prof, e.lado, e.nivel''), 852-857 ('prateleirasVazias' só sem nenhum produto; 'semEndereco' distribui na ordem do SKU); index.template.html:3928 ('RUA_BANC: 3'), 5253-5254 (texto "livre e mais perto" e "Nenhuma prateleira vazia agora").`

### Quando o saldo zera no Bling o produto perde o endereço e volta para "Sem endereço" sem ter o que guardar

Melhoria · impacto médio · esforço médio · conferido em parte

**Hoje:** Produto com saldo zerado é tirado sozinho de todas as prateleiras. Com fornecedor na China, zerar é comum: quando a mercadoria chega, o WMS não lembra mais onde o produto morava e sugere outra prateleira qualquer. Enquanto está zerado, ele aparece na lista Sem endereço, no número do Início e nos Indicadores ("N produtos sem endereço"), embora não exista nada para guardar, e o "faltam N" nunca chega a zero.

**Sugestão:** Guardar o último endereço do produto (o histórico já registra "saldo zerado no Bling") e sugeri-lo primeiro no Recebimento e no Sem endereço quando o produto voltar ("ficava em R3-LA-P1-2A"). Na lista Sem endereço, separar em dois grupos: "Para guardar agora" (com estoque) e "Sem estoque no momento", e contar só o primeiro no Início e nos Indicadores. É mudança de regra (10 e 17): precisa do aval de vocês.

**Ressalva da conferência:** Evidência correta: liberarSemSaldo apaga o vínculo e grava 'saldo zerado no Bling' (core.js:734-756); precisamEndereco não olha saldo (827-850) e o mesmo número vai para os Indicadores (629). Não achei nenhuma função que lembre o último endereço. Porém a parte 'separar com estoque / sem estoque e contar só o primeiro' mexe na regra 10 e na lista 'Precisa de endereço' (26/11), que são regras escritas, e o WMS não guarda saldo: precisamEndereco roda no Início e nos Indicadores e não pode consultar o Bling a cada abertura. Manter a 1ª parte (sugerir o último endereço a partir do histórico, no Recebimento e no Sem endereço): não muda regra. Para a 2ª parte, usar o saldo já guardado pelo cálculo do Comprar (tabela ritmo, atualizado a cada 30 min) só para agrupar a lista, avisando que pode estar atrasado, e tratar como mudança de regra que precisa do aval do Danilo/Eduardo e de novo registro em docs/decisoes.

Onde: `core.js:734-756 ('liberarSemSaldo' apaga de 'produto_enderecos' e grava TIROU 'saldo zerado no Bling'); core.js:827-850 ('precisamEndereco' não olha o saldo); core.js:629 (o mesmo número vai para os Indicadores); index.template.html:5255 ("faltam N").`

### Posições A a H: só uma prateleira por vez, sem oferecer as etiquetas novas, e não dá para imprimir uma etiqueta só

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** Para dar 4 ou 8 posições a um nível inteiro ou a uma rua de produtos pequenos é preciso abrir endereço por endereço em Prateleiras. Depois de mudar, a tela só diz "agora tem N posições": ninguém é lembrado de imprimir as etiquetas C, D, E… e sem elas a separação não tem o que bipar. Quando uma etiqueta estraga, "Imprimir etiqueta" manda de novo todas as posições daquele endereço (até 8). Em Etiquetas, a caixinha fala só em "A e B" e nada mostra quais lugares têm mais posições.

**Sugestão:** Em Endereços › Ajustes, ao lado de "Criar endereços", um bloco "Posições" para aplicar o número a uma rua, lado ou nível de uma vez. Depois de aumentar as posições, oferecer o botão "Imprimir as etiquetas novas (C, D, E)". Em "Imprimir etiqueta" da prateleira, deixar escolher as posições. Em Etiquetas, marcar com um número os lugares com mais de 2 posições e trocar o texto para "Uma etiqueta por posição em todos os lugares".

Onde: `index.template.html:4612-4613 e 4648-4650 (seletor por endereço e o aviso); 4663 (imprime o endereço inteiro); 3351-3353 (com mais de 2 posições sai sempre uma por posição); 5226 (texto "A e B"); 5961-5967 (Ajustes cria endereços sem falar de posições).`

### Indicadores não têm nenhum número de prazo: pedidos atrasados e tempo até a conferência

Adição · impacto médio · esforço médio · conferido no código

**Hoje:** O dono vê quantos pedidos foram separados, por quem e em quantos minutos, mas não vê o que mais importa para o cliente: quantos pedidos passaram do prazo (o WMS já sabe o que é "atrasado" e avisa na hora) e quanto tempo leva da entrada do pedido até a conferência na bancada. O tempo mostrado para na última linha separada; a própria tela diz "Não conta a conferência na bancada".

**Sugestão:** Um bloco "Prazo" nos Indicadores: % dos pedidos conferidos dentro do limite de atraso, tempo médio da entrada na separação até a conferência (em horas de expediente), por dia e por transportadora, e a lista dos que mais demoraram. Os dados já estão guardados em cada pedido.

Onde: `core.js:579 (os indicadores leem só 'iniciado_em' e 'separado_em'); core.js:1277 e 1305 ('conferido_em' e 'criado_em' existem e já são usados pelos atrasados); index.template.html:5615-5616 ("Não conta a conferência na bancada").`

### Comprar não diz de quando é o saldo nem de onde veio o ritmo de saída

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** O saldo e o "a caminho" do Comprar não são lidos na hora: vêm do último cálculo automático, que pode atrasar quando a separação está movimentada. A hora do cálculo só aparece em Ajustes. O ritmo usado é o maior entre três médias (90 dias, 12 meses e o mesmo período do ano passado), mas a tela mostra só "sai X/dia". Para uma compra de 7 a 8 meses de estoque, o dono não consegue ver se o número está puxado por um pico antigo ou por um atacado fora do normal.

**Sugestão:** No alto do Comprar: "Saldos lidos em 01/12 14:30 · Atualizar" (em amarelo se tiver mais de algumas horas). Em cada produto, ao tocar ou passar o mouse: as três médias e qual foi usada ("usando o mesmo período do ano passado: 1,2 cx/dia; 90 dias: 0,7; 12 meses: 0,8").

Onde: `index.template.html:6273 e 6279 (data do cálculo e "Recalcular agora" só em Ajustes); 5327 (a função de data existe na tela do Comprar e não é usada); core.js:1775 (ritmo = o maior dos três); core.js:1804 (q90, q365 e qSazonal vão para a tela e não aparecem).`

### A planta não mostra posições livres nem quais prateleiras são divididas

Visual · impacto baixo · esforço pequeno · conferido no código

**Hoje:** Na planta, a cor de cada prateleira conta só "nível com produto ou sem": um nível de 8 posições com 1 produto aparece igual a um cheio, e o resumo "X de Y lugares com produto" também ignora as posições. Ao tocar, o painel de um endereço de 3+ posições lista só as posições ocupadas, então não dá para ver ali que ainda cabem produtos (o 3D mostra todas). O texto do produto sem posição diz "sem metade", palavra que não vale para 8 posições.

**Sugestão:** No painel da planta, mostrar todas as posições do nível (as livres como "livre", como já é feito no endereço A/B) ou um resumo "3 de 8 posições ocupadas". Trocar "sem metade" por "sem posição". No resumo do alto, contar posições quando o endereço é dividido.

Onde: `index.template.html:4696 e 4703 (cor pela contagem de níveis com produto), 4718-4721 (resumo), 4744 (filtra só as posições ocupadas quando há mais de 2), 4748 ("sem metade").`

### Avisos que mandam para lugares que não existem mais

Remoção · impacto baixo · esforço pequeno · conferido no código

**Hoje:** Três mensagens ficaram de versões antigas: quando o 3D não abre, a tela manda "Use a vista Lista", que não existe (a alternativa é a planta); em Etiquetas sem endereços e no erro de endereço não cadastrado, o texto manda criar "em Endereços › Mapa", mas criar endereços passou para Ajustes (engrenagem) em 27/11. A pessoa procura um botão que não está lá.

**Sugestão:** Trocar para "Volte para a planta" e "Crie em Endereços › Ajustes (engrenagem)". Aproveitar para tirar uma sobra no 3D: a checagem de uma caixa antiga (`.endbox`) nunca é verdadeira, então tocar em outra posição da mesma prateleira no desenho recarrega tudo ("Carregando…") sem precisar.

Onde: `index.template.html:4807 ("Use a vista Lista"), 5198 ("Crie as ruas em Endereços › Mapa"); core.js:684 ("Um administrador cria em Endereços › Mapa"); index.template.html:4860 ('info.querySelector('.endbox')': o painel atual usa a classe 'mp', linha 4839).`

### Histórico só abre por prateleira ou por produto: não há "o que mudou hoje"

Adição · impacto baixo · esforço pequeno · conferido no código

**Hoje:** Para saber quem mexeu nas prateleiras é preciso abrir um endereço ou um produto de cada vez, e cada um mostra só as últimas 100 mudanças, sem filtro de data ou de pessoa. Os Indicadores dão os totais e dizem "o histórico completo fica em Endereços › Prateleiras", mas lá não existe uma lista geral. Quando um produto some do lugar, o admin não tem por onde começar.

**Sugestão:** Em Endereços (ou tocando nos quadros "Trabalho nas prateleiras" dos Indicadores), uma lista "Últimas mudanças" de todos os endereços, com filtro por dia, pessoa e tipo (guardou, tirou, saldo zerado, separação). Cada linha abre a prateleira.

Onde: `core.js:567-573 ('historicoEndereco' exige endereço ou produto e limita a 100; máximo 300); index.template.html:2009-2017 (botão só dentro da prateleira/produto), 5729 (frase dos Indicadores).`

### Produto com saldo não lido aparece como "comprar agora" com quantidade cheia

Defeito · impacto baixo · esforço pequeno · conferido no código

**Hoje:** Se o Bling não devolver o saldo de um produto no cálculo, a tela mostra "saldo ?", mas a conta trata como zero: o produto fica vermelho, com "Pedir já" e a sugestão máxima, e entra na lista copiada para o fornecedor como os outros. É raro, mas num pedido de 7 a 8 meses de estoque o erro sai caro.

**Sugestão:** Com saldo desconhecido, não sugerir quantidade: mostrar "Saldo não lido: toque para atualizar" num grupo à parte, fora do "Copiar lista" e do Excel.

Onde: `core.js:1785-1789 ('Math.max(0, x.saldo || 0)' e 'status' 'agora' quando a conta dá menos que o prazo); core.js:1777 (saldo gravado como nulo quando o Bling não devolve); index.template.html:5363 e 5379 ("saldo ?").`

### Excel da compra: coluna "Quantidade de filmes" também para o que não é filme, e sem o código

Visual · impacto baixo · esforço pequeno · conferido em parte

**Hoje:** O Excel tem só duas colunas, "Produto" e "Quantidade de filmes". Espátula, estufa UV e tapete saem na coluna "de filmes", e não vai o código do produto nem a quantidade em caixas, que é como a empresa fala e como sai no "Copiar lista". O fornecedor ou quem confere pode ler a quantidade errada. As duas colunas foram uma escolha (está no manual), então vale só o ajuste.

**Sugestão:** Renomear a coluna para "Quantidade (unidades)" e acrescentar duas colunas opcionais: "Código" e "Caixas" (vazia para o que não é filme), iguais às do "Copiar lista".

**Ressalva da conferência:** Evidência correta (index.template.html:5440-5441 contra 5466). Mas as duas colunas foram escolha deliberada: o comentário do código (5439) e o manual (07-comprar-e-indicadores.md:44) dizem 'só duas colunas'. Acrescentar Código e Caixas desfaz essa escolha sem que ninguém tenha pedido. Ficar só com a troca do título da coluna para 'Quantidade (unidades)'. Colunas extras só se o Danilo/Eduardo pedirem.

Onde: `index.template.html:5440-5441 (colunas e dados do Excel) contra 5466 (o texto copiado leva SKU, caixas e filmes); docs/manual/07-comprar-e-indicadores.md:44.`

## Início, administração, app e extensão

### Extensão do Checkout repete o que o celular já faz e está com textos antigos

Remoção · impacto alto · esforço médio · conferido em parte

**Hoje:** A conferência pelo celular já mostra o brinde, dá a baixa, marca PEDIDO PRONTO na planilha, calcula a caixa e imprime. A extensão faz as mesmas coisas no Checkout do Bling, está parada desde 17/11 e nunca foi instalada na versão nova. O aviso dela ainda manda tocar em "Atualizar do Bling" e ir em "Administração › Separação", que não existem mais. Qualquer pessoa no PC desliga a trava na engrenagem. Se um pedido for concluído no WMS e depois aberto no Checkout, o brinde pode baixar duas vezes: a proteção depende de o nome do cliente e o texto do brinde chegarem idênticos pelos dois caminhos, e a extensão monta o texto de outro jeito.

**Sugestão:** Decidir o destino da extensão. Se a conferência oficial é pelo celular, tirar dela o brinde, a planilha e a trava e deixar só a calculadora de caixa em 3D (ou aposentar de vez). Se o Checkout continuar em uso, fazer o que a análise de 25/11 já pedia: trava decidida pelo admin no WMS e textos corrigidos. Nos dois casos, riscar a pendência "instalar a v2.6.1" ou cumpri-la.

**Ressalva da conferência:** Confere: textos antigos em extensao/src/content.js:271, trava desligável no PC (content.js:243, options.html:49), versão 2.6.1 e último commit da pasta em 16/11 (bc2d2d8; o achado diz 17/11). O risco de brinde em dobro é plausível, não demonstrado: as chaves são pedido + cliente + texto (core.js:2452) e a extensão manda o.num/o.customer com textos juntados por ' + ' (content.js:283-286); há também chave por item, que pode ou não coincidir. O que a sugestão ignora: o build da tela cola arquivos da pasta da extensão (packer.js, catalog.json e DEFAULT_STRUCTURE de config.js); 'aposentar de vez' não pode apagar extensao/src. E a trava do Checkout é regra escrita (regra 12 e manual 09): tirar é decisão dos donos, com novo registro em docs/decisoes. Apresentar como decisão para o Danilo/Eduardo (o Checkout do Bling ainda é usado?). Se aposentar: manter extensao/src/packer.js, catalog.json e config.js, que a tela usa, e desligar a porta do token no servidor. Se mantiver: corrigir os textos e levar a trava para o admin no WMS. Tratar o brinde em dobro como risco a testar, não como fato.

Onde: `extensao/src/content.js:271 (texto "Atualizar do Bling" e "Administração › Separação"); content.js:243 e extensao/static/options.html:49 (trava desligada no próprio PC); content.js:283-286 (brinde com textos juntados por " + ", pedido o.num, cliente o.customer) contra core.js:1441 e 2452 (chave = pedido + cliente + texto vindos do WMS); extensao/static/manifest.json versão 2.6.1, último commit da pasta bc2d2d8.`

### Chave que assina o app ainda pode ser recriada sozinha, agora com quiosque e repositório público

Defeito · impacto alto · esforço pequeno · conferido no código

**Hoje:** Se os segredos da chave não estiverem cadastrados no GitHub, a montagem do app usa uma chave guardada num espaço temporário que o GitHub apaga depois de 7 dias sem uso, e cria outra sem avisar. O celular recusa a atualização assinada com chave diferente. No celular em modo quiosque, o app não sai com um simples desinstalar: seria preciso ligar ao PC de novo. A senha da chave reserva está escrita no repositório, que é público desde 30/11. Não consegui verificar se os segredos já existem.

**Sugestão:** Conferir em GitHub › Settings › Secrets se ANDROID_KEYSTORE e ANDROID_KEYSTORE_PASSWORD existem. Fazer a montagem parar com erro quando não houver chave, em vez de criar uma nova. Guardar uma cópia da chave fora do GitHub. Leva uns 15 minutos e já estava na análise de 25/11.

Onde: `.github/workflows/apk.yml:31-35 (chave no cache), 82-85 (senha fixa "wms-smart-shield" e keytool -genkeypair quando não há chave).`

### No celular compartilhado a sessão não cai e a separação fica no nome de quem entrou primeiro

Melhoria · impacto médio · esforço pequeno · conferido em parte

**Hoje:** A regra diz que a sessão dura 6 horas sem uso, mas cada chamada ao servidor renova o prazo, inclusive as que a tela faz sozinha (checar atrasados a cada 5 minutos, lista da Separação). Com a tela ligada, o celular nunca pede o PIN de novo. Quem pega o aparelho de outra pessoa separa e confere no nome dela, e os números por pessoa dos Indicadores saem errados. Para trocar são vários toques: Mais › Sair › escolher o nome › PIN.

**Sugestão:** Contar como uso só o toque da pessoa, não as checagens automáticas. Pôr o nome de quem está logado no topo da tela, com um toque para "Trocar de pessoa" que vai direto ao PIN. No celular fixo (quiosque), pedir o PIN depois de alguns minutos parado.

**Ressalva da conferência:** Evidência correta: usuarioDaSessao estende o prazo a cada chamada (core.js:89-93) e a tela chama 'atrasados' sozinha a cada 5 min (index.template.html:2336, 2345), então a sessão nunca vence com a tela aberta; nome e Sair ficam só na gaveta (2178-2182). Mas a regra 9 diz textualmente que a sessão 'se renova a cada chamada': mudar isso é mudança de regra escrita. E trocar de pessoa já é curto: Sair leva à lista de nomes e ao PIN. Não mexer na renovação do servidor sem aval. Fazer na tela: nome de quem está logado visível no topo e, no celular fixo/compartilhado, pedir o PIN de novo depois de alguns minutos sem toque (opção ligada pelo admin).

Onde: `core.js:91 (toda chamada com sessão estende o prazo); index.template.html:2336 e 2345 (chamada "atrasados" a cada 5 min); index.template.html:2178-2182 (nome e Sair só dentro da gaveta do menu).`

### Aviso de pedido novo fica preso à primeira pessoa que entrou no celular

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** O celular é registrado para receber avisos uma vez só por abertura do app. Se a Maria sai e o João entra no mesmo aparelho, os avisos continuam filtrados pelas transportadoras da Maria. Sair do app não tira o aparelho da lista. O aparelho de um usuário removido continua recebendo todos os pedidos, e quem não tem a tela Separação também recebe. O aviso ainda toca a qualquer hora, inclusive de madrugada e no domingo.

**Sugestão:** Registrar o aparelho de novo a cada login. Ao sair, tirar o aparelho da lista. Mandar o aviso só para usuário ativo com a tela Separação. Silenciar fora do expediente (a Bancada já tem esse horário definido) e mostrar um resumo na abertura.

Onde: `index.template.html:2367-2370 (PUSH_OK impede registrar de novo) e 2203 (sair não avisa o servidor nem recarrega a página); core.js:1873-1878 (filtro pelo usuário gravado no aparelho, sem olhar permissão nem horário; aparelho sem usuário cai no "vê tudo"); core.js:1918 (aparelho só sai da lista quando o Firebase recusa).`

### Início não mostra bancada parada nem pedidos com pendência, embora já receba esses dados

Adição · impacto médio · esforço pequeno · conferido no código

**Hoje:** O card grande do Início mostra só quantos pedidos esperam. A mesma consulta já traz o estado das bancadas (impressão parada, PC sem sinal) e os conferidos com pendência (etiqueta, situação, brinde), mas isso só aparece para quem entra na Separação. Quem olha o Início acha que está tudo certo enquanto etiquetas se acumulam sem imprimir.

**Sugestão:** No card "Pedidos para separar", acrescentar dois avisos curtos quando houver: "Bancada 1 parada há X min" e "N conferidos com pendência". Tocar leva à Separação. Não precisa de consulta nova.

Onde: `core.js:1288 (a lista da separação devolve bancadas e pendencias); index.template.html:2587-2596 (o Início usa só r.pedidos).`

### Quem tem só a permissão de Aprovações não vê nada esperando no Início

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** O card "Aprovações" e o número vermelho no menu só são carregados para administrador. Um operador que recebeu a permissão de aprovar entra no Início e não vê que há saídas ou contagens esperando. O número só aparece depois que ele abre a tela Aprovações por conta própria.

**Sugestão:** Mostrar o card Aprovações e o contador no menu para qualquer pessoa com a permissão "Aprovações", não só para admin.

Onde: `index.template.html:2576 (card só com u.admin), 2622 ("if (!u.admin) return" antes de buscar as pendentes), 2624 e 5871 (contador só é preenchido aí ou ao abrir Aprovações); core.js:2744 (o servidor já libera "pendentes" para quem tem "aprov").`

### Token da extensão não pode ser trocado nem desligado

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** A extensão conversa com o WMS por um token fixo, criado uma vez, que vai escrito no endereço da chamada. Com ele dá para pedir baixa de brinde no estoque do Bling e consultar pedidos sem login. Não há botão para gerar outro token nem para fechar essa porta. Se o token vazar (print da tela de Integrações, PC antigo), a única saída é mexer direto no banco. E se a extensão for aposentada, a porta continua aberta.

**Sugestão:** Em Administração › Integrações › Extensão do Checkout, pôr "Gerar novo token" e uma chave liga/desliga. Desligada, o servidor recusa as chamadas de brinde e de separação vindas de fora.

Onde: `core.js:151-155 (token criado uma vez, sem outra forma de trocar); core.js:2424-2430 (chamadas GET "brinde" e "separacao" só com o token); index.template.html:6105-6107 (a tela só mostra o token).`

### Lista de funcionários aberta na internet e bloqueio de PIN por usuário

Melhoria · impacto médio · esforço médio · conferido em parte

**Hoje:** A tela de entrada recebe o nome e o código de todos os usuários ativos sem nenhum login. O endereço do servidor está no repositório, que agora é público. Como o bloqueio por PIN errado é por usuário e não por aparelho, alguém de fora consegue travar todos os funcionários (5 erros = 5 minutos, 10 = 1 hora, 20 = 24 horas) e parar a expedição. Adivinhar o PIN em si é difícil, o risco é o bloqueio. Já constava na análise de 25/11 e ficou mais sério com o repositório público.

**Sugestão:** Bloquear por aparelho além de por usuário. Deixar o admin destravar qualquer pessoa com um toque em Usuários (hoje só destrava ao salvar o usuário de novo). Mandar aviso ao admin quando alguém for bloqueado.

**Ressalva da conferência:** Evidência correta: 'estado' é pública e devolve id e nome (core.js:43-46, 2683-2684); o bloqueio é por usuario_id (62-70) e só destrava ao salvar o usuário (122). Mas a correção proposta não resolve o problema descrito: o servidor não tem identificação confiável do aparelho, quem ataca de fora simplesmente não manda (ou troca) a identificação, e o bloqueio por usuário continuaria travando todo mundo. Além disso o bloqueio que cresce foi decisão recente (0015). Manter 'destravar com um toque em Usuários' e o aviso ao admin. Para o risco de travar a equipe: marcar como conhecidos os aparelhos que já entraram com PIN certo e não deixar tentativa vinda de aparelho desconhecido bloquear quem usa aparelho conhecido (ou só mostrar a lista de nomes a aparelho conhecido). Precisa de desenho e de registro de decisão, por mexer na 0015.

Onde: `core.js:43-46 e 2683-2684 ("estado" é pública e devolve id e nome de todos); core.js:62-71 (bloqueio gravado por usuario_id); core.js:122 (destrava só ao salvar o usuário).`

### Mensagens mandam para menus que não existem mais

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Desde 24/11 a Administração tem só Integrações e Usuários e o resto virou "Ajustes" em cada tela. Vários avisos ainda mandam para o caminho antigo: "Abra o menu › Administração › Bling", "Conecte o Bling primeiro (aba Bling)", "Sincronize em Administração › Bling", "Administração › Separação › Notificações". O manual ainda fala em "seis abas" e em Administração › Separação, Produtos, Brindes e Regras. Quem segue a instrução não acha o lugar. Também não há nenhum atalho de ajuda dentro do WMS.

**Sugestão:** Trocar os textos para o nome atual ("Administração › Integrações", "Ajustes da Separação", "Ajustes dos Produtos") e, onde der, transformar o texto num botão que leva direto ao lugar. Atualizar as páginas 02, 04, 08 e 10 do manual. Pôr um "?" em cada tela abrindo a página dela.

Onde: `index.template.html:2570, 3060, 6155, 6160; core.js:1885; docs/manual/08-administracao.md:3 ("seis abas"); docs/manual/02-separacao-e-expedicao.md:7 e 84; 04-contagem-e-aprovacoes.md:5; 10-problemas-comuns.md:9-14.`

### Menu com ícones repetidos e barra de baixo igual para todo mundo

Visual · impacto médio · esforço pequeno · conferido em parte

**Hoje:** No menu, Separação e Produtos usam o mesmo desenho de caixa, e Recebimento e Comprar usam o mesmo desenho de nota. No celular, onde a pessoa acha pelo ícone, isso confunde. A barra de baixo é fixa: Início, Separar, Contagem, Endereços e Mais. A Contagem ocupa um lugar nobre (houve 4 contagens em 30 dias), enquanto Saída rápida, Produtos e Aprovações (para o admin) ficam a dois toques, dentro de "Mais".

**Sugestão:** Dar um ícone próprio a Produtos e a Comprar. Montar a barra de baixo por perfil: para o admin, trocar Contagem por Aprovações com o número de pendentes; para o operador, usar as telas que ele tem liberadas e mais usa (por exemplo, Saída rápida no lugar de Endereços depois que o armazém estiver endereçado).

**Ressalva da conferência:** Os ícones repetidos conferem (index.template.html:2153-2158: Separação e Produtos com 'caixa'; Recebimento e Comprar com 'nota') e a barra é fixa (2166), mas já filtra pelas permissões e o botão 'Mais' já mostra o número de aprovações pendentes (2168). O dado '4 contagens em 30 dias' não está no repositório e não dá para conferir; a contagem do dia é rotina prevista na regra 5, e trocar Endereços por Saída rápida é palpite. Manter só a troca dos ícones de Produtos e Comprar. A barra por perfil fica como pergunta para o Danilo/Eduardo, apoiada em número real de uso, e não como recomendação pronta.

Onde: `index.template.html:2153-2158 (separar e produtos com 'caixa'; receb e ritmo com 'nota'); index.template.html:2166 (barra fixa com home, separar, contagem, end).`

### Algumas consultas não conferem a permissão de tela

Defeito · impacto baixo · esforço pequeno · conferido em parte

**Hoje:** A tela esconde o menu de quem não tem a permissão, mas o servidor não confere a tela em várias consultas: lista da separação, pedidos separados, busca de pedido, fila e arquivo das etiquetas (com nome e endereço do cliente), contagem do dia e ritmo de venda do produto. Um operador sem a tela Separação ou Comprar não vê os botões, mas os dados saem se a chamada for feita direto. Risco baixo numa equipe pequena, mas a regra escrita diz que o servidor confere a tela de cada ação.

**Sugestão:** Incluir essas consultas na lista que liga cada ação à sua tela: separação e etiquetas na tela "Separação" (a Bancada usa as de impressão, então liberar também para ela), contagem do dia em "Contagem", ritmo do produto em "Comprar" ou "Endereços".

**Ressalva da conferência:** Confere: separacao, separados, acharPedido, filaImpressao, arquivoEtiqueta, contagemDoDia e ritmoProduto estão liberadas (core.js:2696, 2716-2720, 2728, 2731-2732) e fora de TELA_DE_ACAO (2671-2679). Mas a ligação sugerida quebraria telas: ritmoProduto é chamado em Endereços › Prateleiras (index.template.html:4632), não só no Comprar; as chamadas de impressão são da Bancada, que não é uma permissão; e 'separacao' alimenta o card do Início. separacao, separados e acharPedido na tela 'separar'; filaImpressao e arquivoEtiqueta em 'separar' (a Bancada é usada por quem separa; conferir antes); contagemDoDia em 'contagem'; ritmoProduto em 'end', 'produtos' ou 'ritmo'. Rodar os testes de tela depois, porque são chamadas usadas em mais de um lugar.

Onde: `core.js:2671-2679 (lista de ações com tela exigida) não tem separacao, separados, acharPedido, filaImpressao, arquivoEtiqueta, contagemDoDia nem ritmoProduto, que estão liberadas em core.js:2696, 2716-2720, 2728, 2731-2732.`

### Configurações abre com enfeite e não mostra a versão do app

Visual · impacto baixo · esforço pequeno · conferido no código

**Hoje:** A tela Configurações começa com Tema e seis cores de botão, e o tema ainda tem um botão fixo no cabeçalho de todas as telas. O que importa na operação (qual bancada este celular usa, atualizar a tela, celular fixo) fica lá embaixo. Dentro do app aparece o cartão "Baixar o app" para quem já tem o app. E em lugar nenhum dá para ver qual versão do app e da tela está no aparelho, o que dificulta saber se um celular ficou desatualizado.

**Sugestão:** Reordenar: Bancada primeiro, depois Atualizações num cartão só (versão do app instalada, versão da tela, "Atualizar agora"), depois o celular fixo, e a Aparência por último. Tirar o botão de tema do cabeçalho ou deixá-lo só em Configurações. Dentro do app, trocar "Baixar o app" por "Versão 1.10, está em dia" ou "Atualizar".

Onde: `index.template.html:2842-2858 (ordem dos cartões: Tema, Cor, Bancada, App, Atualizar, quiosque, aviso); index.template.html:1928 e 2132 (botão de tema no cabeçalho); index.template.html:2389-2390 (a versão instalada só é lida na hora de oferecer atualização, nunca mostrada).`

### Pasta do WMS antigo, sobras no código e pendências vencidas

Remoção · impacto baixo · esforço pequeno · conferido em parte

**Hoje:** O repositório público ainda carrega o WMS antigo inteiro (Apps Script, cerca de mil linhas), que foi substituído. Na tela sobraram restos: um título "relatório (admin)" sem nada embaixo e um teste da aba "ext" que nunca acontece. O CLAUDE.md lista pendências de 16/11 que já não valem: "ligar o escopo Pedidos de Venda" (a separação já funciona), "o Releases só abre logado porque o repositório é privado" (é público desde 30/11), "instalar a v2.6.1 da extensão". Isso confunde quem for mexer depois.

**Sugestão:** Apagar legado/apps-script-fase1 (o histórico do Git guarda) e manter só legado/planilha-pedidos, que ainda é usada; vale mudar o nome da pasta, já que não é legado. Limpar as duas sobras da tela. Refazer a lista de pendências do CLAUDE.md com a data de hoje. Confirmar com vocês se os dois Apps Script antigos nas contas do Google já foram arquivados.

**Ressalva da conferência:** Confere: legado/apps-script-fase1 tem 1.088 linhas (Codigo.gs 598, Index.html 398, guia 92); título vazio em index.template.html:5941; o teste da aba 'ext' na linha 6077 nunca acontece porque 5950 já troca por 'bling'; e o CLAUDE.md ainda diz que o repositório é privado na pendência do APK. Mas do repositório não dá para saber se o escopo 'Pedidos de Venda' foi ligado nem se a extensão 2.6.1 foi instalada: são fatos do Bling e do PC da expedição. O CLAUDE.md mantém o legado 'só para referência' e condiciona arquivar o WMS antigo a confirmar que o novo está em uso; renomear legado/planilha-pedidos não traz ganho e obriga a mexer na documentação. Limpar as duas sobras da tela e corrigir a frase do repositório privado. Para as demais pendências, perguntar ao Danilo/Eduardo uma a uma antes de riscar. Apagar legado/apps-script-fase1 só depois de eles confirmarem que os Apps Script antigos foram arquivados. Não renomear legado/planilha-pedidos.

Onde: `legado/apps-script-fase1/Codigo.gs (598 linhas) e Index.html (398 linhas); index.template.html:5941 (título vazio) e 5950 com 6077 ("ext" vira "bling" antes do teste); CLAUDE.md, seção "Pendências (em 16/11/2026)"; core.js:1445-1447 (a planilha PEDIDOS segue em uso).`

## Uso da tela (UX)

### Separação: o passo 2 "quantidade" não deixa escolher nada

Remoção · impacto alto · esforço pequeno · conferido em parte

**Hoje:** Depois de bipar a etiqueta da prateleira, quando o item tem 2 ou mais unidades a tela abre o "Passo 2 de 2" com um campo de quantidade e botões − e +. Só que o + não passa da quantidade do pedido e, se a pessoa diminuir, a tela recusa ("Separe tudo antes de confirmar"). Ou seja: o campo e os botões não servem para nada, o texto do botão ("Separei 3 un") nem muda quando a pessoa mexe, e quem não achou tudo na prateleira fica sem saída: não há botão para avisar que faltou.

**Sugestão:** Tirar o campo e o − / +: deixar só o número grande "Pegar 3" e um botão "Separei 3". No lugar do campo, pôr um link "Não tem tudo aqui" que avisa o admin (ou marca o item como faltando) em vez de deixar a pessoa travada. Menos uma coisa para ler em cada linha de cada pedido.

**Ressalva da conferência:** A evidência confere: web/index.template.html:3839-3840 mostra campo, − / + e botão com texto fixo; :3896 limita o + a L.qtd; :3897 recusa menos que L.qtd com "Separe tudo antes de confirmar". Não existe botão de "faltou". Porém o servidor JÁ aceita quantidade parcial (core.js:2322, separarLinhaTx: 0 a l.qtd, grava em lidos e deixa o pedido SEPARANDO; idem lote em :2379). Ou seja, quem trava é só a tela. Tirar o campo joga fora o caso legítimo de produto com principal + reserva (pegar parte em cada endereço). Além disso o passo 2 também é a confirmação obrigatória do "sem endereço" (:3837, :3869), que precisa continuar. Em vez de só remover: decidir entre (a) liberar o parcial que o servidor já aceita ("Peguei 2 aqui, falta 1": a linha fica aberta e aponta o endereço de reserva) ou (b) tirar o campo e pôr "Não tem tudo aqui". Em qualquer caso manter a tela de confirmação quando o produto está sendo guardado na prateleira (sem endereço) e fazer o texto do botão acompanhar o número.

Onde: `web/index.template.html:3839-3840 (campo + botões + "Separei"), :3896 (o + é limitado a L.qtd), :3897 (menor que L.qtd é recusado com toast)`

### Separação pela câmera: abrir a câmera de novo a cada item

Melhoria · impacto alto · esforço médio · conferido em parte

**Hoje:** Na separação a câmera lê uma etiqueta e fecha. No item seguinte a pessoa precisa tocar de novo no botão da câmera e esperar ela ligar. Num pedido de 6 itens são 6 aberturas de câmera. Na conferência e no recebimento a câmera já fica aberta lendo um atrás do outro; na separação não.

**Sugestão:** Usar na separação a mesma leitura contínua da conferência: a câmera fica aberta, mostra por cima da imagem o próximo endereço e a quantidade a pegar, e a faixa verde/vermelha diz se a etiqueta serviu. Fecha sozinha quando o pedido termina.

**Ressalva da conferência:** Evidência correta: :3800 chama campoLeitura sem opts, então :2962 abre a câmera com continuo=false e :3010 fecha após uma leitura; conferência (:4123) e recebimento (:4414) usam contínuo. Mas a comparação é fraca: na conferência os bipes são seguidos no mesmo lugar; na separação a pessoa anda entre prateleiras e, com 2+ unidades, há o passo 2 de confirmação entre uma etiqueta e outra. Câmera ligada andando lê etiquetas vizinhas (erro + vibração) e gasta bateria. O ganho existe, mas é menor que "alto" e exige redesenhar o passo 2 dentro da câmera. Tratar como melhoria média: câmera contínua na separação só se a confirmação de quantidade for feita por cima da imagem (botão "Separei N" na própria câmera) e com pausa entre leituras; testar primeiro em pedidos de itens com 1 unidade, onde já não há passo 2 (:3879).

Onde: `web/index.template.html:3800 (campoLeitura da separação sem a opção de câmera contínua), :2962 (contínuo só com opts.camContinua), :3010 (lê uma vez e fecha), :4123 e :4414 (conferência e recebimento já usam contínuo)`

### Celular com leitor (Bluetooth ou embutido): o bipe se perde se não tocar no campo antes

Melhoria · impacto alto · esforço médio · conferido em parte

**Hoje:** No computador o campo de leitura já vem pronto para o bipe. No celular, de propósito, não (para o teclado não abrir sozinho). Resultado: quem usa leitor no celular precisa tocar no campo antes de cada sequência de bipes, e ao tocar o teclado sobe e cobre metade da tela. Se esquecer, o bipe não vai para lugar nenhum e nada avisa. Não existe ajuste "este aparelho tem leitor". Um PC com tela de toque cai na mesma regra do celular.

**Sugestão:** Fazer a tela escutar o leitor mesmo sem o campo selecionado (o leitor digita muito rápido e termina com Enter, dá para reconhecer), ou criar em Configurações a opção "Este aparelho tem leitor": o campo fica sempre pronto e sem abrir o teclado.

**Ressalva da conferência:** O código diz isso mesmo: :1985-1986 (TOQUE por pointer:coarse ou ontouchstart; focoAuto não foca em aparelho de toque), nenhum ouvinte global de teclas além do login (:2259), Esc (:2190, :4920) e nenhuma chave wms_leitor. O que não tem base é a premissa de uso: CLAUDE.md, docs/manual e docs/decisoes (0009, 0016) descrevem celular com câmera e leitor só no PC da bancada; não há menção a leitor Bluetooth/coletor (busca por bluetooth/coletor em docs = 0). Impacto "alto" não se sustenta sem confirmar que alguém usa leitor no celular. O caso do PC com tela de toque é real, mas raro. Rebaixar para impacto baixo/médio e condicionar: perguntar ao Eduardo se há (ou haverá) leitor no celular ou PC com tela de toque. Se sim, a opção em Configurações "Este aparelho tem leitor" (foco automático com inputmode none) é a mais simples.

Onde: `web/index.template.html:1985-1986 (TOQUE e focoAuto: em aparelho de toque o campo nunca recebe o foco sozinho), :2963 e :4123 (as telas dependem do focoAuto); nenhuma preferência de leitor entre as chaves wms_* e nenhum ouvinte geral de teclas além de :2190, :2259, :4920`

### Não existe som em nenhum lugar: bipe errado na bancada só aparece na tela

Adição · impacto alto · esforço pequeno · conferido no código

**Hoje:** O único retorno físico do WMS é a vibração do celular. O PC da bancada não vibra: produto errado na conferência só mostra a faixa vermelha, e quem está olhando para a caixa, não para o monitor, segue bipando. Com luva ou com o celular no bolso/suporte a vibração também passa despercebida. A análise de 25/11 já tinha anotado "som e voz na bancada" como barato e para vir antes; continua sem fazer.

**Sugestão:** Dois sons curtos gerados pela própria tela (sem arquivo): um "bip" agudo para leitura certa e um som grave duplo para erro; e um terceiro, diferente, quando o pedido fecha. Liga/desliga em Configurações. Começar pela conferência e pela separação.

Onde: `web/index.template.html:2141 (só existe vibrate; busca por AudioContext/Audio/speechSynthesis não encontra nada), :4111 (erro de bipe na conferência: só vibra e pinta a faixa); pendente em docs/analises/2026-11-25-revisao-e-concorrentes.md:283`

### Concluir o pedido: até 90 segundos só com a tela esmaecida

Melhoria · impacto alto · esforço pequeno · conferido em parte

**Hoje:** Ao tocar em "Concluir e imprimir", o WMS muda a situação no Bling, pede a etiqueta, monta a DANFE, baixa o brinde e marca a planilha. Enquanto isso a tela só fica meio apagada e não aceita toque: não há rodinha, nem texto dizendo o que está acontecendo. O limite de espera dessa ação é 90 s. A pessoa não sabe se travou, e a reação natural é fechar ou recarregar. O mesmo "apagado sem explicação" vale para abrir pedido, abrir lote e dar entrada do recebimento.

**Sugestão:** Trocar o "apagado" por um aviso no meio da tela com rodinha e texto do passo ("Mudando a situação no Bling… Pedindo a etiqueta… Mandando para a bancada 1"), e depois de uns 10 s acrescentar "Está demorando mais que o normal, não feche". No botão, trocar o texto para "Concluindo…", como a Saída rápida já faz.

**Ressalva da conferência:** Confere: :828 .loading é só opacity .6 + pointer-events none (não há rodinha em .loading); :2033 finalizarPedido e concluirRecebimento com 90000 ms; :4149-4154 o Concluir usa só busy; a Saída rápida troca o texto do botão (:3132). O ponto fraco é a sugestão: o finalizarPedido é UMA chamada só, o servidor não devolve o passo em que está. Mostrar "Mudando a situação… Pedindo a etiqueta…" seria texto por tempo, inventado, e pode dizer algo falso. Aviso central com rodinha e texto genérico verdadeiro ("Concluindo o pedido no Bling e mandando a etiqueta para a bancada N… não feche"), botão "Concluindo…" e, após ~10 s, "Está demorando mais que o normal". Passo a passo real só se o servidor for dividido em chamadas, o que é outro esforço.

Onde: `web/index.template.html:828 (.loading = só opacidade .6 e sem toque), :2140 (busy), :2033 (finalizarPedido e concluirRecebimento com limite de 90000 ms), :4149-4154 (Concluir usa só busy), comparar com :3132 (Saída troca o texto do botão para "Lançando no Bling…")`

### Mensagem de erro some sozinha em 5 segundos (e a de sucesso em 2,6)

Melhoria · impacto alto · esforço pequeno · conferido no código

**Hoje:** Quase todo erro aparece numa faixa no rodapé que some sozinha em 5 s, mesmo quando o texto é longo e pede uma ação, por exemplo "R2-LA-P1-3 não é o endereço de X. Vá até R1-LA-P2-3 ou…" ou o aviso de rede "…Se você tinha confirmado, pode ter ido: confira antes de repetir…". Quem está andando com o produto na mão olha para a tela e a mensagem já foi. Na conferência isso foi resolvido com uma faixa vermelha que fica; na separação, contagem, saída e recebimento não.

**Sugestão:** Erro não some sozinho: fica até a pessoa tocar para fechar ou até o próximo bipe certo. Na separação, mostrar o erro dentro do cartão do passo (em vermelho, como na conferência), junto do endereço certo. Sucesso pode continuar sumindo sozinho.

Onde: `web/index.template.html:2139 (toast: 5000 ms para erro, 2600 ms para o resto), :3876-3877 e :2068 (mensagens longas que usam esse aviso), :4097 (a conferência já tem alerta fixo, cf-alerta)`

### Aviso de erro fica escondido quando há uma janela aberta

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** As janelas de confirmação abrem por cima de tudo, com um fundo escuro. Os avisos do rodapé ficam atrás desse fundo. Então um erro que acontece com a janela aberta (por exemplo, no recebimento, "Mais de um produto: escolha na lista" ou "Nada encontrado" ao procurar o produto do item da nota) aparece escurecido atrás da janela, ou nem aparece. A pessoa bipa, nada muda e ela não sabe por quê.

**Sugestão:** Quando houver janela aberta, mostrar o aviso dentro dela (uma linha vermelha acima dos botões) em vez de no rodapé.

Onde: `web/index.template.html:2095 (showModal, janela na camada de cima), :80 (fundo preto 60%), :813 (o aviso é z-index 70 na página, abaixo da janela), :4476 (toast disparado com a janela "Qual produto é este item?" aberta)`

### Etiqueta errada na separação: o código errado fica no campo e estraga o próximo bipe

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Na separação, quando a pessoa bipa algo que não serve (etiqueta de outra prateleira, código de produto), a tela avisa mas deixa o texto lido dentro do campo. Com leitor, o próximo bipe é escrito colado no anterior e dá erro de novo ("Isso não é uma etiqueta de endereço"), mesmo estando certo. A pessoa precisa apagar o campo à mão. Na contagem acontece o mesmo quando o bipe não é etiqueta. A conferência e o recebimento já limpam o campo a cada leitura.

**Sugestão:** Limpar o campo de leitura sempre, deu certo ou deu errado (e, no computador, deixar o cursor nele pronto para o próximo bipe).

Onde: `web/index.template.html:2961 (o Enter chama a tela e não limpa o campo), :3868, :3874, :3876-3877 (erros da separação saem sem limpar nem redesenhar), :3238 (contagem sai antes de limpar na :3240); comparar com :4119 e :4410 (conferência e recebimento limpam)`

### Contagem do dia: dois toques a mais por produto e resultado que pode ficar fora da tela

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** Depois de confirmar a contagem de um produto, a única saída é "Voltar para a lista", e na lista tocar no próximo. São 2 toques e uma carga de tela a mais por produto, todo dia. Além disso o resultado (bateu / diferença) é desenhado abaixo do formulário, sem a tela rolar até ele: em celular pequeno a pessoa confirma e pode não ver o que aconteceu. Na conferência de pedidos já existe o botão "Conferir o próximo".

**Sugestão:** No cartão do resultado, pôr o botão principal "Contar o próximo: <produto> · <endereço>" (a lista já está na ordem do caminho) e deixar "Voltar para a lista" como segundo. Rolar a tela até o resultado e esconder o formulário já enviado.

Onde: `web/index.template.html:3254-3259 (resultado em #resultado com só "Voltar para a lista", sem rolar até ele), :3161 (a lista do que falta já existe em memória), comparar com :4053 e :4062 ("Conferir o próximo")`

### Endereços: "Tirar" o produto e "Liberar sem estoque" agem com um toque só

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** Tocar em "Tirar" num produto da prateleira tira ele do endereço na hora: sem pergunta e sem desfazer (perde a quantidade anotada e, se era o principal, outro endereço assume). Um toque errado com luva e o produto vira "sem endereço". Em Ajustes, "Liberar sem estoque" tira de todos os endereços todos os produtos zerados também com um toque, e a lista do que foi liberado aparece num aviso que some em 2,6 s, sem tempo de ler. O resto do WMS confirma ações bem menores (reabrir separação, tirar da fila).

**Sugestão:** "Tirar": mostrar por uns 6 s um aviso "Tirado de R1-LA-P2-3 · Desfazer" (desfazer guarda de novo com a mesma quantidade). "Liberar sem estoque": primeiro mostrar a lista do que vai sair e pedir confirmação; depois deixar o resultado na tela, não num aviso que some.

Onde: `web/index.template.html:4645-4646 (data-tira chama desvincularEndereco direto), :5975-5976 (liberarSemSaldo direto, resultado só em toast), :2139 (aviso de sucesso dura 2600 ms)`

### Recebimento: para guardar, o endereço tem que ser digitado (não há botão de câmera)

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** Na janela "Guardar", o texto pede para bipar a etiqueta da prateleira, mas o campo não tem o botão da câmera que existe em todas as outras leituras. No celular sem leitor a pessoa precisa digitar "R1-LA-P2-3" no teclado, ou aceitar a sugestão sem conferir onde guardou de verdade. A janela de escolher o produto do item da nota tem o mesmo problema: pede "Bipe" e não tem câmera.

**Sugestão:** Pôr o mesmo botão de câmera nesses dois campos. No Guardar, quando existe sugestão, oferecer também um botão grande "Guardei em <sugestão>" para o caso mais comum sair em um toque.

Onde: `web/index.template.html:4439-4440 (campo #gend sem botão de câmera, com o texto "Bipe a etiqueta"), :4469 (#lbusca sem câmera), comparar com :2957 (campo de leitura padrão tem o botão #camb)`

### Internet caiu: a lista de pedidos envelhece calada e os históricos ficam em "carregando…" para sempre

Melhoria · impacto médio · esforço pequeno · conferido no código

**Hoje:** A Separação se atualiza sozinha a cada minuto, mas se a internet cair o erro é ignorado: a tela continua mostrando "Sincronizado com o Bling · 10:32" e a mesma lista, sem nenhum aviso (só muda de cor depois de 10 minutos). Nos históricos de saída e de contagem, se a busca falhar, o texto "carregando…" fica na tela para sempre, sem "tentar de novo". Na busca de produto, sem rede a lista de sugestões simplesmente não abre. Em nenhum lugar existe um aviso geral de "sem internet".

**Sugestão:** Uma faixa fina no topo, em todas as telas, quando o aparelho fica sem rede ou quando 2 chamadas seguidas falham: "Sem internet: o que você vê pode estar desatualizado", que some sozinha quando volta. Nos históricos, trocar o "carregando…" por "Não deu para carregar · Tentar de novo". Fica de pé a pendência da análise anterior (guardar a tela e as bibliotecas no aparelho).

Onde: `web/index.template.html:3735 (atualização da separação: catch vazio, "tenta no próximo"), :3707 (rótulo de sincronizado), :3109 e :3151 (histórico de saídas: "carregando…" e catch vazio), :3180 e :3193 (contagens: idem), :2933 (sugestões: erro só fecha a lista); nenhum ouvinte de online/offline no arquivo; pendente em docs/analises/2026-11-25-revisao-e-concorrentes.md:311-315`

### Textos com jargão: "estoque virtual", "kit", "1ª metade do caminho"

Melhoria · impacto médio · esforço pequeno · conferido em parte

**Hoje:** Na hora de pegar numa prateleira dividida, a tela diz "da posição A (1ª metade do caminho, à esquerda)": a pessoa tem que traduzir "metade do caminho" parada na frente da prateleira, quando o que ela precisa é "esquerda" ou "direita". Na saída e na entrada aparecem "Caixa (estoque virtual): a baixa sai dos filmes/componentes" e "Esse kit é estoque virtual: procure o componente", termos do Bling que a equipe não usa. Na tela convivem "posição", "metade", "prateleira", "endereço" e "localização" para coisas parecidas.

**Sugestão:** Na separação: "Pegue 3 da ESQUERDA (etiqueta …-2A)", com a palavra esquerda/direita grande; guardar "1ª metade do caminho" só para a tela de Endereços, onde se monta a prateleira. Trocar "estoque virtual/kit/componente" por frases diretas: "Esta caixa é montada com filmes: a baixa sai dos filmes" e "Este conjunto não tem estoque próprio: escolha qual peça dele sai". Fixar um vocabulário: "endereço" = o código da etiqueta, "posição" = A/B dentro dele.

**Ressalva da conferência:** Os textos existem (:3330 posTxt; :2684, :2706, :2715, :3099 com "estoque virtual/kit/componente"). Mas o texto da posição JÁ diz o lado: "1ª metade do caminho, à esquerda/direita" (ladoTxt). E desde o último commit há até 8 posições (A a H), em que o texto vira "3ª de 4, contando da esquerda"; a sugestão "Pegue da ESQUERDA" só serve para prateleira de 2. "1ª metade do caminho" é a definição oficial da regra 11 (decisão de 17/11/2026): pode sair da frase da separação, mas não mudar de sentido. Na separação, pôr o lado em destaque e em primeiro ("ESQUERDA · etiqueta …-2A") para 2 posições e "3ª contando da esquerda" para mais de 2, sem mexer na regra A/B. Trocar "estoque virtual/kit/componente" por frases diretas na Saída e Entrada. Padronizar vocabulário é trabalho de texto, não urgente.

Onde: `web/index.template.html:3805 e :3821 (texto da posição na separação), :3330 (posTxt: "1ª metade do caminho, à …"), :3099, :2706, :2715 (mensagens com "estoque virtual", "kit", "componente")`

### Recarregou ou apertou Voltar do navegador: volta para o Início e perde a conferência

Melhoria · impacto médio · esforço médio · conferido no código

**Hoje:** O WMS não conversa com o botão Voltar do navegador: no Chrome (PC da bancada ou celular sem o app) apertar Voltar sai do WMS em vez de voltar uma tela. E toda vez que a página recarrega ela abre no Início, não onde a pessoa estava. Na conferência os bipes já feitos ficam só na memória da tela: se recarregar no meio de um pedido de 15 itens, tem que achar o pedido de novo e bipar tudo outra vez. No app Android o botão voltar já é tratado; no navegador não.

**Sugestão:** Ligar o Voltar do navegador à mesma seta de voltar da tela. Guardar no aparelho a tela e o pedido em andamento (e os bipes da conferência daquele pedido) para reabrir no mesmo ponto depois de recarregar.

Onde: `web/index.template.html:2192-2193 (navegação própria, sem histórico do navegador; busca por pushState/popstate/history.back = 0), :2195-2201 (voltar tratado só no app Android), :2240 (ao abrir vai sempre para 'home' ou 'bancada'), :4024 (bipes da conferência só em CONF.lidos, em memória)`

### Botões pequenos para dedo com luva em pontos de uso frequente

Visual · impacto baixo · esforço pequeno · conferido em parte

**Hoje:** Os botões principais são grandes (46 a 52 px), mas alguns de uso frequente ficaram abaixo do mínimo confortável de 44 a 48 px: o X vermelho que explica por que um lançamento não foi para o Bling (36 px), o X de limpar a busca (36 px), as caixinhas de marcar (24 px), os links tipo "Trocar o produto" (32 px de altura), os seletores de período/segmento (38 px) e, no cadastro de endereços, os botões de posição (36 px). Com luva ou com uma mão só, erra-se o toque.

**Sugestão:** Subir todos para pelo menos 44 px de área de toque (o desenho pode continuar pequeno: aumenta-se só a área invisível em volta). Prioridade para o X de erro e para as caixinhas de marcar, que ficam em listas apertadas.

**Ressalva da conferência:** Parte confere: .mov-x 36 px (:455), X da busca 36 (:234), button.link 32 (:745), .metades 36 (:94), .eg-col 34 (:539), checkbox 24 (:386). Mas o item ".seg button 38 px" está errado: :1857 redefine .seg button para min-height 44 px (e .chip/.tabs para 44). A caixinha de 24 px normalmente fica dentro de uma linha/label tocável. E o achado é duplicado de "Alguns toques ainda são pequenos para o dedo". Juntar com o achado "Alguns toques ainda são pequenos para o dedo" num item só, tirando .seg da lista e conferindo caso a caso se a caixinha de marcar já tem a linha inteira como área de toque.

Onde: `web/index.template.html:455 (.mov-x 36×36), :234 (.busca button 36×36), :386 (checkbox 24×24), :745 (button.link min-height 32), :424 (.seg button 38), :94 (.metades button 36), :539 (.eg-col 34); referência dos grandes em :751 e :982`

## Visual

### 'Feito' é laranja em umas telas e verde em outras

Visual · impacto alto · esforço pequeno · conferido em parte

**Hoje:** Com a cor padrão (Laranja Smart), linha separada, contador completo na conferência antiga e o aviso de sucesso aparecem em laranja, a mesma cor do botão principal, do item marcado e do pedido 'rápido'. Já na conferência nova, na separação por lista e nos 'conferidos', feito é verde. A pessoa não consegue aprender 'verde = pronto': numa tela o laranja quer dizer 'toque aqui', na outra quer dizer 'já foi'.

**Sugestão:** Regra única: verde (--sucesso) para tudo que está feito/ok; laranja só para ação principal e seleção. Trocar para --sucesso nos pontos antigos e apagar a definição repetida de .st.ok.

**Ressalva da conferência:** A inconsistência existe, mas boa parte da evidência é CSS morto: .conf-it (:111-112), .linha .ck.f (:229) e .passo i.f (:222) não são usados em nenhum ponto do JavaScript (0 ocorrências após a linha 1900), e .st.ok da :221 é sobrescrito pela :730 (verde). Logo essas telas "laranjas" não aparecem para ninguém. Os casos vivos são outros: #toast.ok (:815), .card.bom com borda --acc-line (:928, usado em "Pedido separado", "Tudo separado", "Bateu com o Bling"), .brinde-box.ok (:117) e a barra de progresso .pc-barra (:1080). .pc.rapido usa --laranja como cor de serviço de envio, não como "feito". Reescrever: trocar para --sucesso em #toast.ok, .card.bom e .brinde-box.ok; apagar o CSS morto (.conf-it, .linha .ck, .passo, .st.ok da :221). Impacto médio, não alto.

Onde: `web/index.template.html: laranja em 112 (.conf-it.ok .cnt background var(--acc)), 229 (.linha .ck.f), 221 (.st.ok com --acc2), 222 (.passo i.f), 815 (#toast.ok). Verde em 730 (.st.ok de novo, agora --sucesso), 1379 (.sp-it.ok .ck), 1392 (.cf-it.ok .ck), 1070 (.pc-tag.ok). Urgência também laranja: 1060 (.pc.rapido --faixa var(--laranja)).`

### Números em negrito saem 'borrados': o peso da fonte não é carregado

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Os números grandes (quantidade contada, saldo, diferença, contadores da conferência) usam a fonte DM Mono em negrito, mas a página só baixa essa fonte nos pesos normal e médio. O navegador 'engorda' a letra por conta própria e o número fica empastado, com o zero cortado pesado. Dá para ver na captura da contagem: o '400' e o '472,6' parecem de outra fonte. É justamente o número que a pessoa precisa ler de longe.

**Sugestão:** Escolher um dos dois: (a) carregar também o peso 700 do DM Mono no link da fonte, ou (b) padronizar todo número em DM Mono peso 500 e dar destaque pelo tamanho. A opção (b) não baixa nada a mais e deixa o visual mais limpo.

Onde: `web/index.template.html:18 carrega 'DM+Mono:wght@400;500'. Uso em 600/700: linha 111 (.conf-it .cnt font:700 20px var(--mono)), 160, 231, 392 (600 40px), 801 (.kpis b 600), 810 (.big 48px 600); 25 ocorrências de font:600/700/800 com var(--mono). Visto em test/shots/06_contagem_pendente.png.`

### Aviso de sucesso é laranja forte e cobre o que está embaixo

Visual · impacto médio · esforço pequeno · conferido em parte

**Hoje:** Depois de uma saída ou contagem dar certo, aparece uma faixa laranja larga no pé da tela. Laranja forte parece alerta, não 'deu certo'. Nas duas capturas ela aparece por cima de conteúdo: na Saída rápida cobre os ícones da barra de baixo; na contagem cobre os números Bling/Contado/Diferença. Como a pessoa trabalha rápido, o aviso tapa exatamente o que ela quer conferir ou o próximo botão.

**Sugestão:** Sucesso em verde (ou escuro neutro com o ícone verde), erro em vermelho. Mostrar o aviso no topo, logo abaixo do cabeçalho, onde não cobre botões nem a barra. Conferir no celular se a posição acima da barra está valendo (pode ser só o instante da animação na captura).

**Ressalva da conferência:** Cor: confirmado (:815 usa --acc, que no padrão é laranja; a captura test/shots/05_saida_hist.png mostra a faixa laranja). Posição: na captura a faixa está de fato por cima dos ícones da barra, mas o CSS manda ficar 92 px acima do pé quando há barra (:964), o que livraria a barra; a captura provavelmente pegou o quadro da animação de entrada (.25 s). Não dá para afirmar que cobre no uso real sem testar no aparelho. Sobrepõe-se em parte ao achado da cor do 'feito'. Manter só: sucesso em verde/neutro. A mudança de posição para o topo fica condicionada a conferir no celular se o aviso parado realmente cobre a barra ou os números.

Onde: `web/index.template.html:813-816 (#toast no pé da tela; .ok usa var(--acc)), 964 (com a barra deveria ficar a 92 px do pé). Visto em test/shots/05_saida_hist.png e 06_contagem_pendente.png.`

### No modo escuro, o alerta de 'bipe errado' fica com letra branca sobre vermelho claro

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Quem usa o tema escuro vê o aviso mais importante da conferência (produto errado bipado) com texto branco em cima de um vermelho claro/rosado: fica difícil de ler, justo o aviso que foi feito para ser visto de longe. O mesmo acontece com o 'tique' branco sobre verde claro nas linhas conferidas. (Conferido pelo código; não há captura do escuro.)

**Sugestão:** Usar a cor de texto que já existe para isso (--bad-ink e --sucesso-ink) no lugar do branco fixo, como o aviso de bancada parada já faz.

Onde: `web/index.template.html:1843 (.cf-alerta background:var(--bad);color:#fff) com --bad:#ff7a7a no escuro (linha 40) e --bad-ink:#0f0f0f (46). Mesmo caso em 1379 e 1392 (color:#fff sobre --sucesso #4ade80, linha 43). O certo está em 1866 (.banc-alerta usa var(--bad-ink)).`

### Seis cores de botão para escolher: cada aparelho fica com uma cara

Remoção · impacto médio · esforço pequeno · conferido em parte

**Hoje:** Em Configurações dá para trocar a cor dos botões entre Verde, Branco, Preto, Laranja Smart, Azul e Roxo/rosa, em claro e escuro: 12 combinações. Cada celular pode ficar diferente, o que atrapalha na hora de explicar ('aperta o botão laranja') e multiplica os casos em que uma cor fica ruim (ex.: Branco no claro vira botão branco com borda; Azul confunde com o azul de 'informação'). Dá trabalho de manter e não ajuda a operação.

**Sugestão:** Ficar só com Laranja Smart (identidade da marca) e, no máximo, uma opção neutra (Preto). Tirar Verde, Branco, Azul e Rosa. Manter a escolha claro/escuro. Corrigir também o comentário que ainda diz que o verde é o padrão.

**Ressalva da conferência:** Os fatos conferem: CORES tem 6 opções (:2133-2134), blocos data-cor nas :58-67, padrão real 'laranja' (:23) e comentário desatualizado "Verde é o padrão" (:57). Mas o resto é opinião: não há relato de confusão, o custo de manter é de poucas linhas de variáveis, e é uma preferência por aparelho que alguém pediu (a cor verde #dafa9c era o visual original). Remover função escolhida pelo usuário sem perguntar não se justifica só pelo código. Não há decisão registrada a favor nem contra. Transformar em pergunta para o Danilo/Eduardo: "alguém usa Verde, Branco, Azul ou Rosa?" Se não, reduzir para Laranja + Preto. De certo, só corrigir o comentário da :57.

Onde: `web/index.template.html:58-67 (cinco blocos data-cor × 2 temas), 2133-2134 (lista CORES com 6 opções), 23 (padrão real é 'laranja') contra o comentário da linha 57 ('Verde é o padrão').`

### Tamanhos de letra demais (cerca de 40, com meios pixels)

Visual · impacto médio · esforço médio · conferido no código

**Hoje:** A tela usa uns 40 tamanhos de letra diferentes, incluindo 12,5 / 13,5 / 14,5 / 15,5 / 16,5 px. Na prática, textos do mesmo tipo (legenda, apoio, nome do produto) ficam com tamanhos levemente diferentes de uma tela para outra, o que dá cara de coisa remendada. Há ainda textos de 9, 10 e 11 px, embora o próprio arquivo diga 'nada abaixo de 12 px'.

**Sugestão:** Fixar 6 tamanhos em variáveis (12, 14, 16, 18, 22 e número grande) e 3 pesos (400, 600, 700), e ir trocando tela por tela. Subir para 12 px os textos pequenos que a pessoa precisa ler (rótulo de quantidade na separação, etiqueta do brinde, títulos do menu).

Onde: `web/index.template.html: contagem de font-size no CSS: 13px ×68, 14px ×63, 15px ×50, 12.5px ×37, 14.5px ×26, 13.5px ×22, 15.5px ×13 etc. Regra declarada na linha 980 ('Nada abaixo de 12 px'); abaixo disso em 1359 (.sp-end small 11px), 1400 (.cf-brinde-t small 11px), 1483 (#gaveta .grp 11px), 961 (10px), 1029 (9px). O mesmo texto muda 4 vezes: .hcont.meia .anel b small em 660, 1011, 1029 e 1886.`

### Seletor 'Bancada 1 / Bancada 2' herda o desenho de outro componente

Defeito · impacto médio · esforço pequeno · conferido no código

**Hoje:** Existem dois componentes diferentes com o mesmo nome no arquivo: um de 2 botões grandes (feito para escolher a bancada) e outro de 3 opções pequenas. O segundo vale por cima do primeiro. Pelo código, a escolha da bancada (2 botões) fica desenhada numa grade de 3 colunas, com um terço vazio à direita e botões menores do que o planejado. (Conferido pelo CSS; não há captura dessa tela.)

**Sugestão:** Dar nomes diferentes aos dois e deixar a escolha da bancada com 2 botões ocupando a largura toda, altos (52 px), já que é tocada toda hora antes de concluir.

Onde: `web/index.template.html:199-201 (.seg em 2 colunas, botão de 52 px com borda) e 423-425 (.seg de novo, 3 colunas, botão sem borda de 38 px), mais 1857. Uso: linha 3927 (escolhaBancada monta class="seg" com 2 botões).`

### Camadas de estilo antigas, desfeitas por outras mais abaixo

Remoção · impacto médio · esforço médio · conferido no código

**Hoje:** O visual foi refeito várias vezes e as versões antigas ficaram no arquivo. Exemplo: o efeito de 'vidro' é ligado em quatro lugares e desligado à força mais abaixo; a altura do botão é 52, depois 46, depois 48 no celular; a das pílulas é 44, 40, 42 e 44 de novo. Isso não aparece para a equipe, mas é o motivo de cada ajuste visual quebrar outra coisa e de pequenas diferenças entre telas.

**Sugestão:** Uma limpeza só de aparência (sem mudar fluxo): apagar o que está morto (vidro, alturas repetidas, definições em dobro), reduzir os 65 '!important' e deixar um bloco único de 'peças básicas' (botão, campo, cartão, pílula, aviso) no começo do CSS.

Onde: `web/index.template.html: vidro em 297, 948, 949 e 956, anulado em 1307-1310 com !important; botão em 751 (52px), 982 (46px), 991 do bloco celular (48px); pílulas em 779/804 (44), 982 (40), 992 do bloco celular (42), 1857 (44); comentário desatualizado em 940-942; 65 ocorrências de !important.`

### No computador, as telas mudam de formato em larguras diferentes

Visual · impacto médio · esforço médio · conferido no código

**Hoje:** O menu fixo aparece a partir de 1024 px, mas a Separação só vira duas colunas em 1200, Comprar e Produtos em 1100, e o Início em 4 colunas em 1200. Num notebook pequeno ou com a janela não maximizada (1024 a 1199), a pessoa vê o menu de computador com o conteúdo de celular esticado na largura toda: cartões muito largos, linhas compridas, botões de ponta a ponta.

**Sugestão:** Usar um corte só para 'computador' (1100 px, o que o projeto já descreve) para menu fixo e colunas. Entre 768 e 1099, manter o conteúdo centralizado na largura de leitura (640 a 820 px), como já é feito em Contar e Pedido.

Onde: `web/index.template.html:236 (menu fixo em min-width:1024px), 241 (conteúdo até 1480px), 247 e 272 (colunas só em 1200px), 1820 (Produtos em 1100px), 5314 (Comprar em 1100px), 3660 (Separação larga em 1200px), 271 (Contar/Pedido centralizados em 820px).`

### Alguns toques ainda são pequenos para o dedo

Visual · impacto médio · esforço pequeno · conferido no código

**Hoje:** A maior parte dos botões já tem 44 px, mas sobraram alvos de 32 a 38 px: os links de texto ('Ver todas', 'Ver mais'), a opção de confirmar à mão na conferência, a etiqueta da caixa no cartão do pedido, os filtros do histórico e a escolha A/B da prateleira (36 px). Com pressa ou luva, é fácil errar o toque ou acertar o vizinho.

**Sugestão:** Altura mínima de 44 px para tudo que é tocável no celular (pode manter o texto pequeno, aumentando só a área de toque).

Onde: `web/index.template.html:745 (button.link min-height:32px), 1396 (.cf-mao 32px), 1073 (.pc .cxchip 32px), 94 (.metades button 36px), 613 (.pt-end-b .chip 36px), 436 (.btn-mais 38px), 1178 (.mv-filtro .chip 38px).`

### Cantos arredondados e sombras sem padrão

Visual · impacto baixo · esforço médio · conferido no código

**Hoje:** Existem 3 variáveis de arredondamento (8, 12, 20), mas a tela usa mais de 20 valores soltos: cartão comum 20, cartão no celular 22, cartão do Início 18, cartão de pedido 18, linha de histórico 14, botão de filtro 12, barra de baixo 22. Lado a lado na mesma tela, as caixas têm curvas diferentes. Sombras: 28 variações.

**Sugestão:** Quatro arredondamentos só (8, 12, 20 e pílula) e duas sombras (o que flutua e janela). Trocar os números soltos pelas variáveis que já existem.

Onde: `web/index.template.html:42 (--r-sm 8, --r-md 12, --r-lg 20). Valores soltos: 12px ×22, 14px ×14, 10px ×11, 16px ×7, 22px ×6, 18px, 24px, 26px, 9px, 7px. Exemplos: 371 (.card r-lg), 991 (.card 22px no celular), 1007 do bloco do Início (.dash>.card 18px), 1057 (.pc 18px), 1111 (.hm 14px), 1257 (.btn-filtro 12px), 955 (#barra 22px).`

### Botões do aviso vermelho da bancada com letra fora do padrão

Defeito · impacto baixo · esforço pequeno · conferido no código

**Hoje:** Os botões 'Tentar de novo', 'Tirar da fila' e 'Mandar para a bancada 2' dentro do aviso vermelho pedem uma fonte que não existe no arquivo; a regra inteira de letra é descartada e eles saem sem negrito e num tamanho diferente dos outros botões. Há também um link na lista de Endereços com arredondamento apontando para uma variável que não existe.

**Sugestão:** Trocar pela variável certa da fonte (--font) e pelo arredondamento padrão. Dois consertos de uma palavra.

Onde: `web/index.template.html:1870 (font:700 14px var(--sans,inherit); só existem --font e --mono, linha 44) e 619 (.se-c border-radius:var(--r); só existem --r-sm/--r-md/--r-lg, linha 42).`

### Animação de abertura de 2 segundos toda vez que abre o app

Remoção · impacto baixo · esforço pequeno · conferido em parte

**Hoje:** Ao abrir o WMS, o escudo aparece, balança, cresce e a tela inteira fica laranja por cerca de 2 segundos antes de mostrar o conteúdo. No celular da expedição isso se repete a cada vez que o app é aberto de novo. É bonito na primeira vez e vira espera depois (a captura do Início no teste saiu coberta pela animação).

**Sugestão:** Encurtar para cerca de 0,6 s (só o escudo surgindo e sumindo), ou mostrar a abertura só na tela de entrar. Tirar o trecho da tela cheia de laranja.

**Ressalva da conferência:** A animação de 2,1 s com a tela laranja existe (:1284-1304). Mas não é "toda vez": :25 e :29 pulam quando já abriu na mesma sessão (sessionStorage), na Bancada e com movimento reduzido; reabrir o app que estava em segundo plano não repete, só abertura a frio. Ela tem pointer-events:none e roda enquanto a tela já está carregando estado/usuário (chamadas de ~0,5 s cada), então a espera real acrescentada é bem menor que 2 s. A captura coberta é efeito do teste, não do uso. Rebaixar: "encurtar a abertura para ~1 s (ou sumir assim que a tela estiver pronta)". É gosto visual, impacto baixo; perguntar ao Eduardo antes, pois foi feita sob medida.

Onde: `web/index.template.html:1284-1304 (#abertura com animações ab-fundo, ab-logo e ab-cheia de 2.1s; #abcheia background:#ff4e00), 25 e 29 (só pula quando já abriu na mesma sessão, na Bancada ou com movimento reduzido). Visto em test/shots/01_home_admin.png.`

## O que mais apareceu (funções que nenhuma área tinha olhado)

### Integrações mostra "Conectado" mesmo quando o Bling ou o Melhor Envio caíram, e a "Busca automática" está sempre verde

Melhoria · impacto alto · esforço médio

**Hoje:** Se o Bling derrubar a autorização (acontece quando alguém mexe no app do Bling ou o acesso é revogado), a busca de pedidos para de funcionar em silêncio: a cada 2 minutos ela falha e ninguém é avisado. Em Administração › Integrações continua escrito "Conectado", porque a tela só olha se existe uma chave guardada, não se ela ainda funciona. Em Ajustes da Separação, a linha "Busca automática no Bling a cada 2 minutos" aparece sempre com o visto verde, mesmo que a última busca tenha sido ontem. O aviso do Início só aparece para quem nunca conectou. O único sinal é uma linha cinza pequena na Separação ("Última busca no Bling · data"). Com o Melhor Envio é parecido: o token pessoal tem validade no painel deles, mas o WMS grava como se valesse 10 anos; quando vence, cada pedido de Azul/Latam/Correios fica sem etiqueta no Concluir e a tela de Integrações segue dizendo "Conectado". (A análise de 25/11 sugeriu um painel "Saúde"; não foi feito.)

**Sugestão:** Guardar a hora e o motivo da última falha da busca automática e do Melhor Envio. Com 3 falhas seguidas ou mais de 10 minutos sem busca: faixa vermelha no Início do admin e na Separação ("O WMS perdeu a conexão com o Bling desde 14:02: reconectar") e notificação no celular do admin. Em Integrações, trocar "Conectado" por "Funcionando · última resposta às 14:32" ou "Parou às 14:02: motivo". Na "Busca automática", ficar verde só se a última busca tiver menos de 10 minutos. No token do Melhor Envio, pedir a data de validade que o painel mostra e avisar 7 dias antes.

Onde: `supabase/functions/wms/core.js:160 e 171 ("conectado" = existe chave guardada); core.js:189 (token pessoal do Melhor Envio gravado com validade de 3650 dias) e 242/254 (só descobre que venceu quando o Melhor Envio recusa); core.js:296 (falha ao renovar só gera erro, sem registro) e 1631-1636 (a busca automática não guarda falha); web/index.template.html:6016 (linha "Busca automática" sempre com class "estado ok"), 6080-6082 (selo Conectado), 2570 (Início só avisa se nunca conectou), 3658 e 3707 (único sinal: linha "Última busca no Bling").`

### Produto novo no Bling só entra no WMS se o admin lembrar de sincronizar; até lá o pedido mostra "item não está no WMS"

Melhoria · impacto alto · esforço médio

**Hoje:** A lista de produtos do WMS é uma cópia do Bling que só é atualizada quando o admin toca em "Sincronizar produtos agora" (Produtos › Ajustes). Nada roda sozinho. Se alguém cadastra um produto novo, cria um anúncio/cópia na Shopee, muda o código de barras ou muda quantos filmes vão numa caixa, o WMS continua com o cadastro antigo. Na separação, o pedido com produto novo aparece como "Este item não está no WMS (sem cadastro sincronizado). Confira à mão": sem endereço, sem bipe, e quem está no corredor não tem como resolver. Caixa com quantidade de filmes alterada no Bling continua descontando a quantidade antiga da prateleira. Além disso, produto novo chega desligado e nenhuma tela avisa que ele chegou.

**Sugestão:** Quando um pedido trouxer um produto que o WMS não conhece, buscar só aquele produto no Bling na hora (é uma consulta). Rodar a sincronização completa sozinha de madrugada, em pedaços, como o Comprar já faz. Depois de cada sincronização, mostrar no Início do admin "3 produtos novos chegaram desligados: ligar?" com atalho. Manter o botão manual.

Onde: `supabase/functions/wms/core.js:345-385 (sincronizar só é chamado pela tela; a busca automática em 1630-1637 não chama); core.js:1138-1139 e 1162 (produto não encontrado vira linha sem cadastro) e 2249 ("Confira esse item à mão e confirme"); web/index.template.html:3804 e 3836 (aviso na separação), 6154-6155 ("Sincronize sempre que cadastrar produto novo ou mudar o código de barras"), 6162-6168 (único lugar que sincroniza).`

### Lançamento interrompido no meio fica preso em "lançando" e some de Aprovações e de Erros

Defeito · impacto médio · esforço pequeno

**Hoje:** Quando o admin aprova uma saída ou entrada (ou toca em "Tentar de novo"), o WMS marca o lançamento como "lançando" antes de falar com o Bling. Se o servidor for cortado nesse instante (o plano gratuito corta funções demoradas, ou a conexão cai), o lançamento fica nesse estado para sempre: não volta para Aprovações, não aparece em "Erros para resolver" e ninguém sabe se o Bling baixou ou não. No histórico de quem lançou aparece um X com "Erro desconhecido" e o texto "Nada mudou no estoque", o que pode não ser verdade.

**Sugestão:** Lançamento parado em "lançando" há mais de 2 minutos passa a aparecer em Aprovações › Erros para resolver, já marcado como incerto ("O Bling pode ter lançado: confira o saldo e toque em Resolvido por fora"), usando o tratamento de erro incerto que já existe. No histórico, mostrar "não confirmado" em vez do X com "nada mudou".

Onde: `supabase/functions/wms/core.js:2587 e 2621 (marca LANCANDO antes do Bling); 2593-2601 (só vira OK ou ERRO se a função terminar); 2574-2578 (Aprovações lista só PENDENTE); 2604 (Erros lista só ERRO); busca por LANCANDO no arquivo: nenhum lugar recupera o que ficou parado. web/index.template.html:3052-3056 (qualquer outro estado cai no X com "Erro desconhecido") e 3063 ("Nada mudou no estoque").`

### Operador lançou saída ou entrada errada: não consegue cancelar enquanto espera aprovação

Adição · impacto médio · esforço pequeno

**Hoje:** Toda saída de operador vai para Aprovações. Se a pessoa percebe na hora que errou a quantidade ou o produto, não há o que fazer na tela: o histórico mostra só "aprovação". Ela precisa avisar o admin de boca para recusar, e o natural é lançar outra certa em seguida. O admin então vê duas saídas parecidas do mesmo produto e pode aprovar as duas, baixando em dobro no Bling. Na contagem isso já foi resolvido (a nova substitui a pendente); na saída e na entrada não.

**Sugestão:** No histórico da Saída rápida e da Entrada, a linha que está "em aprovação" e é da própria pessoa ganha um "Cancelar" (com confirmação). O lançamento vira "cancelado por quem lançou" e sai de Aprovações. Em Aprovações, quando houver duas saídas pendentes do mesmo produto e da mesma pessoa no mesmo dia, mostrar um aviso "parece repetida".

Onde: `supabase/functions/wms/core.js:889-892 (movPendente só grava); 2579-2585 (recusar só por quem aprova: ação "decidir" exige a permissão aprov em 2744); mapa de ações 2687-2743 não tem nenhuma ação de cancelar; web/index.template.html:3053 (linha pendente mostra só o selo "aprovação"), 3069 (linha do histórico sem botão).`

### Funcionário removido ou desativado continua recebendo no celular os avisos de pedido novo, com nome do cliente

Defeito · impacto médio · esforço pequeno

**Hoje:** Remover ou desativar um usuário derruba o acesso dele, mas o celular continua na lista de avisos. Como o usuário não existe mais, o WMS trata aquele celular como "sem restrição" e manda a notificação de todos os pedidos, de todas as transportadoras, com número do pedido e nome do cliente. Isso vale também para celular pessoal de quem saiu da empresa, até a pessoa desinstalar o app. Sair do app (botão Sair) também não tira o aparelho da lista.

**Sugestão:** Ao remover ou desativar um usuário, apagar os celulares registrados no nome dele. No envio, pular celular cujo usuário não está ativo. Ao tocar em Sair, tirar o aparelho da lista (essa parte já tinha sido sugerida em 25/11 e continua pendente). Em Administração › Usuários, mostrar em cada pessoa "2 celulares recebem avisos" com opção de tirar.

Onde: `supabase/functions/wms/core.js:98-109 (removerUsuario apaga usuário e tentativas, não os dispositivos); 131 (desativar só derruba a sessão); 1873-1878 (lista só usuários ativos; celular sem usuário cai em veTransp com u vazio); 1082 (veTransp: sem usuário = vê tudo); 1918 (o celular só sai da lista se o app for desinstalado). web/index.template.html:2203 (sair() não avisa o servidor).`

### Dois usuários com o mesmo nome se misturam, e trocar o nome faz a pessoa perder o próprio histórico

Defeito · impacto médio · esforço pequeno

**Hoje:** O cadastro aceita dois usuários com o mesmo nome (ex.: duas "Maria"). Como saídas, entradas, contagens e separações guardam só o nome de quem fez, as duas passam a ver as saídas e contagens uma da outra em "minhas", e os indicadores por pessoa somam as duas como uma só. O contrário também acontece: se o admin corrige o nome de alguém ("Edu" para "Eduardo"), a pessoa deixa de ver tudo o que lançou antes e os indicadores passam a mostrar duas pessoas. Isso pesa agora porque a pendência é justamente recadastrar os funcionários.

**Sugestão:** Recusar nome repetido ao criar ou renomear ("Já existe uma Maria: use Maria S."). Ao renomear, atualizar o nome nos registros antigos, ou (melhor, um pouco mais de trabalho) passar a guardar o código do usuário junto do nome nos lançamentos novos.

Onde: `supabase/functions/wms/core.js:110-136 (salvarUsuario não confere nome repetido e permite trocar o nome); 1020, 1031 e 1041 (históricos filtram por usuario = nome); 921, 1463, 2218 (lançamentos e separação gravam u.nome); 1874 (o próprio código já trata "nome repetido não vale" nas notificações). web/index.template.html:6205-6209 (Novo usuário só valida nome vazio e PIN).`

### Ajustes › Brindes: o SKU é digitado à mão sem conferir, e os textos que ficaram sem produto continuam não sendo guardados

Melhoria · impacto médio · esforço pequeno

**Hoje:** Para o brinde baixar no Bling, o admin escreve numa tabela o texto da planilha e o SKU, os dois digitados de memória. O WMS salva qualquer coisa: um SKU com letra trocada só aparece dias depois, como pendência "SKU não existe" num pedido já conferido. A tela também não mostra quais textos de brinde a equipe está usando na planilha e que ainda não têm produto: eles aparecem só como pendência pedido a pedido. Por isso a aba continua vazia e nenhum brinde baixa. O texto de ajuda ainda fala em clicar "Brinde colocado" no Checkout, que não é mais o caminho principal. (Guardar os textos sem produto foi sugerido em 25/11 e não foi feito.)

**Sugestão:** Trocar o campo de SKU por busca de produto (a mesma da Saída rápida) e recusar SKU que não existe na hora de salvar. Acima da tabela, um bloco "Textos que chegaram sem produto" (do mais frequente para o menos, com o último pedido) e um toque para ligar ao produto. Atualizar o texto de ajuda para "ao concluir o pedido na bancada". Salvar linha a linha em vez de apagar e regravar a tabela toda.

Onde: `web/index.template.html:6338-6344 (tabela com input livre para texto e SKU; ajuda fala do Checkout); supabase/functions/wms/core.js:2480-2488 (salvarBrindes apaga tudo e regrava, sem conferir se o SKU existe); 2470 (o erro "SKU não existe nos produtos sincronizados" só aparece na hora da baixa); 1442 e 2447 (texto sem produto vira só mensagem da pendência, não é guardado em lista).`

### O depósito do Bling é escolhido sozinho e não aparece em nenhuma tela

Melhoria · impacto médio · esforço pequeno

**Hoje:** Todo lançamento do WMS (saída, entrada, ajuste de contagem, brinde) e toda leitura de saldo vão para um depósito do Bling. Esse depósito é escolhido automaticamente na primeira vez (o padrão do Bling ou, se não houver, o primeiro da lista) e fica gravado para sempre. Nenhuma tela mostra qual é, nem deixa trocar. Se o Bling tiver mais de um depósito (o próprio WMS já explica erros falando em "outros depósitos") ou se o depósito padrão for trocado lá, o WMS segue lançando no antigo e as contagens passam a dar diferença sem motivo aparente.

**Sugestão:** Em Administração › Integrações, no cartão do Bling, mostrar "Depósito usado pelo WMS: Geral" com botão "Trocar" (lista dos depósitos ativos, com confirmação, porque muda onde o estoque é lançado). Avisar o admin se o depósito gravado deixar de existir ou ficar inativo no Bling.

Onde: `supabase/functions/wms/core.js:330-339 (escolherDeposito pega o padrão ou o primeiro e grava; só roda se estiver vazio); 148 e 157 (o valor até é enviado para a tela em config); 934 e 899-906 (saldo e mensagens dependem dele). web/index.template.html: nenhuma ocorrência de "deposito"/"depósito" (a tela nunca mostra).`

### Históricos que cortam sem avisar: saídas param em 100 linhas e "Todos os separados" em 5.000 pedidos

Melhoria · impacto baixo · esforço pequeno

**Hoje:** O histórico de saídas (e o de entradas) mostra no máximo 100 linhas: ao chegar nelas o botão "Ver mais" simplesmente some, mesmo com o filtro em "90 dias". Também não há busca por produto, então o admin não consegue responder "quanto de LIMPATELA saiu por perda neste trimestre?". Em "Todos os separados", a tela baixa os 90 dias inteiros de uma vez (lento no celular) e o servidor corta em 5.000 pedidos; com 100 pedidos por dia passando pelo WMS, 90 dias dão cerca de 9.000, e os mais antigos ficam de fora sem aviso, com os contadores do filtro errados.

**Sugestão:** Nos históricos de saída e entrada: campo de busca por produto e "Ver mais" sem teto (carregando de 30 em 30), ou ao menos o aviso "mostrando as 100 mais recentes". Em "Todos os separados": abrir com 7 dias e buscar mais só quando a pessoa pedir outro período; os contadores do filtro vêm do servidor. Um "Baixar Excel" nesses dois históricos resolve a consulta do trimestre (já sugerido em 25/11 em "para pensar depois").

Onde: `supabase/functions/wms/core.js:1045 e 1024 (limite máximo 100, sem filtro por produto); web/index.template.html:3150 ("Ver mais" some quando limHist chega a 100); core.js:1307-1309 (separados: até 90 dias, limit 5000) e 1311 (cada linha ainda é reprocessada); web/index.template.html:3627 (a tela pede sempre os 90 dias ao abrir).`

### Ajustes da Separação: três botões "Salvar" na mesma tela e uma escolha que parece aplicada mas não vale

Visual · impacto baixo · esforço pequeno

**Hoje:** A tela "Pedidos e bancada" tem três blocos, cada um com o seu botão: "Salvar", "Salvar conferência" e "Salvar aviso". Quem muda as horas de atraso e toca no "Salvar" de cima acha que errou o botão (na prática os dois gravam a mesma coisa); quem escolhe a situação "Depois de conferido" vê a janela fechar com a opção marcada, mas ela só vale depois de rolar e tocar em "Salvar conferência" (a própria janela precisa avisar isso em letra pequena). Se sair da tela antes, a situação no Bling continua a antiga e os pedidos conferidos não mudam de situação, sem nenhum aviso.

**Sugestão:** Gravar cada escolha na hora (situação "depois de conferido", caixinha da DANFE, horas de atraso), com um "Salvo" discreto ao lado do campo, como já acontece ao ligar/desligar produto. Manter botão só onde se cola segredo (planilha e Firebase). Se preferir manter os botões: um único "Salvar" fixo no rodapé e aviso "Você tem alterações não salvas" ao sair.

Onde: `web/index.template.html:6001 (botão "Salvar"), 6013 ("Salvar conferência"), 6029 ("Salvar aviso"); 6035-6036 ("Salvar" e "Salvar aviso" chamam a mesma gravação); 6056 e 6058 (a janela fecha com a opção marcada e o texto "Depois toque em Salvar conferência para valer"); 6039 (só esse botão grava a situação).`

## Sugestões descartadas na conferência

- **Filme contado só em caixas com vírgula: conta de cabeça e erro fácil** (contraria decisão anterior): O código é como descrito (3216-3217, 3223, 5527, 5547). Mas a decisão 0014 diz: 'Contagem: ... contado só em caixas (12,6)' e, em Alternativas, 'Caixas + filmes soltos ("1 cx + 5 filmes"): descartado pelo Danilo/Eduardo'. A sugestão de dois campos (caixas fechadas + filmes soltos) é justamente a alternativa descartada.
