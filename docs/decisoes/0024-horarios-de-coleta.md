# 0024: Horários de coleta ordenam a Separação

## Situação
Aceita pelo Danilo e pelo Eduardo (04/12/2026). Os horários vieram deles (Eduardo, 04/12/2026). Retoma a alternativa deixada para depois na decisão 0020 ("ordenar a fila pelo horário de coleta").

## Contexto
A lista "A separar" vinha na ordem da data do pedido. Cada transportadora tem um horário diferente para o pedido sair (levar no ponto, pedir a coleta), e a equipe tinha de lembrar de cabeça qual pedido precisava estar pronto primeiro. Um pedido da Braspress separado às 15h perdia a coleta do dia, enquanto um pedido da Rodonaves que só sairia às 14:30 era separado antes.

## Decisão
- Horários de Brasília, guardados em `config` `COLETA_HORARIOS` (JSON) e editados pelo admin em Ajustes da Separação › aba Avisos › Horários de coleta (cada mudança salva na hora). Vazio = o padrão abaixo.
- Padrão (04/12/2026):
  - Shopee, Mercado Livre, J&T e Loggi: levar no ponto até 11:00 (seg–sáb).
  - Correios: pedir a coleta até 10:00 (seg–sáb) e até 14:30 (seg–sex).
  - Melhor Envio (Azul, Latam, Jadlog e a Azul direto do Bling): até 10:30 (seg–sáb) e até 16:00 (seg–sex).
  - Braspress: pedir a coleta entre 13:30 e 14:15 (seg–sex): abre às 13:30, limite 14:15.
  - Rodonaves: até 14:30 (seg–sex).
  - Outras e sem transportadora: sem horário.
- Sábado só os horários marcados (os da manhã; o expediente vai até 13h). Domingo nada. Feriado conta como dia normal, como o atraso (decisão 0020).
- A transportadora do pedido é a família do filtro da Separação (`grupoTransp`, depois de `transpMarket` reconhecer Shopee, Mercado Livre e Loggi pelo número da loja). Melhor Envio com PAC/SEDEX vira Correios e segue o horário dos Correios.
- Cada pedido ainda não conferido (a separar e separado esperando a bancada) ganha a **próxima coleta**: o próximo limite depois de agora, hoje ou no próximo dia com horário. Quem chega depois do último limite do dia vai para o primeiro do próximo dia útil.
- **Passou**: o último limite de hoje que passou depois que o pedido entrou na separação, sem ele ser conferido. O cartão mostra "passou das 11:00" em vermelho e o pedido vai para a próxima coleta.
- A lista "A separar" e os separados ainda não conferidos ficam na ordem da próxima coleta (mais cedo primeiro); empate como antes (data e número; nos separados, quem espera há mais tempo). Pedido sem horário vem depois dos que têm coleta hoje e antes dos que só têm coleta em outro dia.
- O cartão mostra "coleta 11:00", "coleta amanhã 10:00" ou "coleta seg 10:00" (Braspress "coleta 13:30–14:15"), em vermelho a menos de 30 minutos. No topo, "Próxima coleta: Correios 10:00 · 5 pedidos (2 separados)", com o filtro de transportadora, e o botão "Separar juntos" que abre o lote com os pedidos dessa coleta.

## Alternativas
- Horários fixos no código: mudar um horário exigiria publicar de novo. A tabela fica em `config`, editável na tela.
- Contar feriados: precisaria de um calendário de feriados (nacionais e de Cianorte). Fica para depois, como no atraso.
- Uma linha por transportadora em vez de grupos: o Eduardo passou os horários por grupo (os marketplaces juntos, o Melhor Envio com Azul, Latam e Jadlog); grupos deixam mudar uma vez para todas.

## Consequências
- A ordem de "A separar" muda: o lote, que começa com os 15 primeiros da lista, passa a partir dos pedidos da coleta mais próxima.
- O atrasado continua marcado (faixa e "há N h de exp."), mas no quadro dos separados não vai mais sozinho para o topo: a ordem é a da coleta.
- Sem mudança no banco: só uma chave nova em `config`, criada quando o admin muda um horário.
