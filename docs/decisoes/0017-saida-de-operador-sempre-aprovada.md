# 0017: Saída de operador sempre passa por Aprovações

## Situação
Aceita (27/11/2026), pelo Eduardo.

## Contexto
Desde as permissões por usuário (24/11/2026), um operador com a ação *Lançar direto no Bling* dava baixa na saída rápida sem aprovação. A saída rápida é a forma mais fácil de dar baixa em dobro (item que já está em NF ou pedido) ou de sumir com estoque.

## Decisão
A **saída rápida de operador vai sempre para Aprovações**, com ou sem *Lançar direto no Bling*. Só o admin dá baixa direto. A permissão continua valendo para a entrada, o acerto de saldo e a entrada do recebimento.

## Alternativas
- **Manter a permissão decidindo:** rápido para quem tem, mas sem segundo par de olhos nas baixas.
- **Também a entrada sempre aprovada:** não foi pedido; a entrada não faz sumir estoque.

## Consequências
- Mais itens em Aprovações para o admin aprovar.
- A tela do operador sempre mostra "Enviar saída para aprovação".
