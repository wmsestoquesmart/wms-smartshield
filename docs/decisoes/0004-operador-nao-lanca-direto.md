# 0004: Saída e entrada de operador passam por aprovação

## Situação
Aceita

## Data
2026-11-19

## Contexto
A saída rápida lançava direto no Bling para qualquer usuário. Um erro de operador (produto ou quantidade errada, ou baixa de item que já estava em nota) mexia no estoque oficial sem ninguém revisar.

## Decisão
- Saída rápida e entrada rápida de **operador** ficam em `movimentos` com status `PENDENTE` e só vão para o Bling quando um admin aprova em Aprovações (`decidir` com id `M<id>`). Recusada vira `RECUSADO`.
- **Admin** lança direto.
- Operador ganhou a tela **Entrada rápida**; o admin tem **Entrada e saldo** (entrada com motivo e acerto de saldo).
- Erro do Bling aparece como um X que explica o motivo.

## Alternativas
- **Lançar direto e o admin revisar depois:** descartada; o erro já estaria no Bling e geraria um segundo lançamento para corrigir.

## Consequências
- O saldo do Bling só muda depois da aprovação; até lá, o pendente aparece em Aprovações e no contador do menu.
- O admin precisa olhar Aprovações com frequência.
