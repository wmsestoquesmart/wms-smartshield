# 0002: Supabase (função + Postgres) e Vercel no lugar do Apps Script

## Situação
Aceita

## Data
2026-11-16

## Contexto
A primeira versão (`legado/apps-script-fase1/`, apagada do repositório em 03/12/2026; fica no histórico do Git) rodava em Google Apps Script, com uma planilha fazendo papel de banco. Era lenta, não tinha transações (o brinde e o token do Bling precisam de trava) e era difícil de testar. O volume é pequeno, cerca de 100 pedidos/dia, então o custo tinha de ficar perto de zero.

## Decisão
- O servidor roda numa Supabase Edge Function (`wms`) com o Postgres do mesmo projeto, região us-east-1, plano Free.
- A tela é estática, na Vercel (Hobby), publicada a cada push na `main`.
- A tela chama a função com `?forceFunctionRegion=us-east-1` para ela rodar ao lado do banco: cerca de 0,5 s por chamada em vez de 3 s.
- Verify JWT fica desligado. O WMS tem login próprio por PIN, e o retorno do OAuth e a extensão não mandam chave do Supabase. As tabelas têm RLS ligado e nenhuma política, para a API pública não ler nada.

## Alternativas
Não ficou registrado na época quais outras plataformas foram comparadas. Pesaram o custo zero, ter Postgres de verdade (transações e travas) e publicar de forma simples.

## Consequências
- O plano Free **pausa o projeto depois de 7 dias sem uso** e limita a CPU da função (cerca de 2 s). Por isso a sincronização vai em lotes e os cálculos em rodadas pequenas.
- O cron de 2 em 2 minutos ([integrações](../tecnico/integracoes.md#agendamento-supabase-pg_cron--pg_net)) mantém o projeto ativo.
- O retorno do OAuth não pode servir HTML: faz 302 para a tela.
