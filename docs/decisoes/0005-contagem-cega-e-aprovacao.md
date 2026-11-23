# 0005: Contagem cega; toda diferença vai para aprovação; lança a diferença

## Situação
Aceita. Substitui a regra anterior de ajuste automático para diferenças pequenas.

## Data
2026-11-17

## Contexto
A contagem cíclica começou com ajuste automático: diferenças pequenas (abaixo de limites de quantidade e valor) iam direto para o Bling, e só as grandes esperavam o admin. Na prática, ajustes automáticos escondiam erros de contagem e de processo.

## Decisão
- **Cega:** o saldo do Bling só aparece depois de confirmar a quantidade contada.
- **Toda** diferença, pequena ou grande, vai para Aprovações. Nada é ajustado no Bling sem um admin aprovar. Limites e valores em reais saíram da contagem e da aprovação.
- O ajuste lança **a diferença** registrada na contagem, nunca o saldo absoluto.
- "Corrigir quantidade" na aba Produtos (21/11/2026) segue o mesmo caminho: vira uma contagem.

## Alternativas
- **Ajuste automático abaixo de um limite:** era a regra anterior; retirada.
- **Lançar o saldo absoluto contado:** descartada; uma venda entre a contagem e a aprovação seria apagada.

## Consequências
- Mais trabalho para o admin em Aprovações, em troca de nenhum ajuste sem revisão.
- O relatório de perdas em R$ saiu no mesmo dia; o histórico de saídas ficou na própria Saída rápida.
- Registros antigos podem ter o status `AJUSTADO AUTOMÁTICO`.
