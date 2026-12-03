# 0020: Atraso em horas de expediente; abrir o pedido não prende

## Situação
Proposta (03/12/2026), feita a pedido do Eduardo na verificação geral de 01/12/2026 (expedição). Falta o aceite do Danilo e do Eduardo.

## Contexto
O atraso contava horas corridas desde que o pedido entrou na separação: pedido que entrava na sexta às 17h virava "atrasado" no sábado à tarde, e na segunda cedo abria uma janela com muitos pedidos de uma vez, que a equipe aprendeu a fechar em "Depois". A janela também não aparecia para quem estava separando ou conferindo.

Abrir um pedido só para olhar já deixava ele "separando" no nome de quem abriu (no lote, todos os pedidos), sem jeito de soltar. O contador "em andamento" ficava inflado e os colegas evitavam pedidos que estavam parados.

## Decisão
- O atraso (`ATRASO_HORAS`, padrão 24) conta **só horas de expediente**: segunda a sexta das 8h às 19h, sábado das 8h às 13h, domingo fechado, horário de Brasília (o mesmo da tela Bancada). Feriado ainda conta como dia normal.
- O atrasado não abre mais janela: vira uma faixa fixa no topo da Separação (tocar abre a lista) e o número no Início. Com o WMS em segundo plano, continua a notificação do aparelho.
- Abrir um pedido ou um lote não muda nada. O pedido passa para "separando", no nome de quem separa, quando a primeira linha dele é separada; o tempo de separação (`iniciado_em`, Indicadores) começa aí. No lote, todos os pedidos da viagem recebem o mesmo início (a tela devolve o início do lote ao separar).
- Pedido que outra pessoa já começou: a tela pergunta "Fulano está separando. Assumir?" antes de abrir.
- Reserva leve: abrir um pedido (ou um lote) para separar guarda quem abriu por 10 minutos, renovados a cada linha separada. A lista mostra "Fulano abriu há N min", o lote não marca sozinho esses pedidos e quem tenta abrir um deles recebe a pergunta "Assumir?". O status não muda: a reserva só evita que duas pessoas saiam atrás dos mesmos pedidos.

## Alternativas
- Ordenar a fila pelo horário de coleta de cada transportadora: precisa cadastrar os horários; fica para depois.
- Botão "largar o pedido": com a nova regra, só prende quem separou algo, e quem assume passa a ser o dono ao separar.

## Consequências
- Os pedidos que estavam "separando" só porque alguém abriu (nada separado, sem falta registrada) voltam para "a separar" com o SQL de 03/12/2026 em `sql/schema.sql`.
- O tempo médio de separação passa a contar da primeira linha separada, não de quando o pedido foi aberto: fica um pouco menor e mais perto do real.
