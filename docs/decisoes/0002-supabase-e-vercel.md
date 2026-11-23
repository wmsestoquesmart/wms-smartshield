# 0002: Supabase (função + Postgres) e Vercel no lugar do Apps Script

## Situação
Aceita

## Data
2026-11-16

## Contexto
A primeira versão (`legado/apps-script-fase1/`) rodava em Google Apps Script com uma planilha como banco. Era lenta, sem transações (o brinde e o token do Bling precisam de trava) e difícil de testar. O volume é pequeno (cerca de 100 pedidos/dia), então o custo precisa ficar perto de zero.

## Decisão
- Servidor numa **Supabase Edge Function** (`wms`) com **Postgres** do mesmo projeto, região us-east-1, plano Free.
- Tela estática na **Vercel** (Hobby), publicada a cada push na `main`.
- A tela chama a função com `?forceFunctionRegion=us-east-1`, para rodar ao lado do banco (cerca de 0,5 s por chamada em vez de 3 s).
- Verify JWT desligado: o WMS tem login próprio por PIN, e o retorno do OAuth e a extensão não mandam chave do Supabase. Tabelas com RLS ligado e sem políticas, para a API pública não ler nada.

## Alternativas
Não ficou registrado na época quais outras plataformas foram comparadas. O que pesou: custo zero, Postgres de verdade (transações e travas) e publicação simples.

## Consequências
- O plano Free **pausa o projeto depois de 7 dias sem uso** e limita a CPU da função (cerca de 2 s): sincronização em lotes e cálculos em rodadas pequenas.
- O cron de 2 em 2 minutos ([integrações](../tecnico/integracoes.md#agendamento-supabase-pg_cron--pg_net)) mantém o projeto ativo.
- O retorno do OAuth não pode servir HTML: faz 302 para a tela.
