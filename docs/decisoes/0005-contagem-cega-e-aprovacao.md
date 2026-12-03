# 0005: Contagem cega; toda diferença vai para aprovação; lança a diferença

## Situação
Aceita. Substitui a regra anterior de ajuste automático para diferenças pequenas. Ajustada pela [0021](0021-aprovacao-com-contexto-e-recontagem-cega.md) (03/12/2026): valor em R$ no cartão de aprovação, só como informação, e recontagem cega.

## Data
2026-11-17

## Contexto
A contagem cíclica começou com ajuste automático: diferenças pequenas (abaixo de limites de quantidade e valor) iam direto para o Bling, e só as grandes esperavam o admin. Na prática, o ajuste automático escondia erros de contagem e de processo.

## Decisão
- A contagem é cega: o saldo do Bling só aparece depois de confirmar a quantidade contada.
- **Toda** diferença, pequena ou grande, vai para Aprovações. Nada é ajustado no Bling sem um admin aprovar. Limites e valores em reais saíram da contagem e da aprovação.
- O ajuste lança a diferença registrada na contagem, nunca o saldo absoluto.
- "Corrigir quantidade" na aba Produtos (21/11/2026) faz o mesmo caminho: vira uma contagem.

## Alternativas
- Ajuste automático abaixo de um limite: era a regra anterior, foi retirada.
- Lançar o saldo absoluto contado: descartada, porque uma venda entre a contagem e a aprovação seria apagada.

## Consequências
- O admin tem mais trabalho em Aprovações, e nenhum ajuste passa sem revisão.
- O relatório de perdas em R$ saiu no mesmo dia; o histórico de saídas ficou na própria Saída rápida.
- Registros antigos podem ter o status `AJUSTADO AUTOMÁTICO`.
