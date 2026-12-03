# Banco de dados

Fonte: [`sql/schema.sql`](../../sql/schema.sql). O script é idempotente (`create table if not exists`, `add column if not exists`) e pode ser rodado de novo. Todas as tabelas têm RLS ligado e nenhuma política.

O WMS não guarda saldo oficial. As quantidades por endereço são auxiliares e o saldo vem sempre do Bling.

## Acesso

| Tabela | Guarda |
|---|---|
| `usuarios` | nome, hash do PIN, `admin`, `ativo` |
| `sessoes` | token da sessão e quando expira |
| `tentativas` | erros de PIN por usuário e até quando está bloqueado |
| `config` | chave/valor: credenciais e tokens (Bling, Melhor Envio, Firebase, planilha), `SALT`, `CRON_TOKEN`, situações da separação, prazos de compra, produtos por dia etc. Saúde das integrações: `BLING_FALHA`, `ME_FALHA`, `BUSCA_FALHA` (última falha, `{desde, em, msg, n}`), `CRON_VISTO` (última chamada do cron), `SAUDE_AVISO` (problemas já avisados no celular; só grava com o Firebase configurado). Produtos: `PROD_NOVOS` (ids dos produtos novos que chegaram do Bling, para o aviso do Início; `saudeVisto` limpa), `PROD_BUSCADOS` (SKU desconhecido de pedido → última tentativa no Bling, uma a cada 6 h), `PROD_AUTO_DIA`/`PROD_AUTO_FASE`/`PROD_AUTO_VEZ` (sincronização de madrugada). |
| `oauth_states` | `state` do OAuth e para onde voltar depois de autorizar |
| `dispositivos` | token FCM de cada celular com o app, para as notificações |

## Produtos e movimentos

| Tabela | Guarda |
|---|---|
| `produtos` | cópia do cadastro do Bling: SKU (`codigo`), GTIN, `formato`/`tipo_estoque` (kit virtual = `E`/`V`), `componentes`, `valor`, `situacao`, `ultima_contagem`, `visivel` (ligado no WMS) |
| `movimentos` | saídas, entradas, brindes, ajustes e acertos. `tipo`: SAIDA, ENTRADA, BRINDE, AJUSTE, ACERTO. `status`: PENDENTE (operador, aguarda aprovação), OK, ERRO, RECUSADO. `chave` torna o brinde idempotente; `bling_ids` guarda os lançamentos criados |
| `contagens` | cada contagem: saldo do Bling na hora, contado, diferença, valor da diferença e `status` (OK, PENDENTE, APROVADO, REJEITADO; registros antigos podem ter AJUSTADO AUTOMÁTICO) |
| `brindes` | texto do brinde → SKU e quantidade |

## Endereços

| Tabela | Guarda |
|---|---|
| `enderecos` | `codigo` (`R1-LA-P2-3`), rua, lado (`LA`/`LB`), profundidade, nível |
| `produto_enderecos` | produto em endereço, `principal` (no máximo um por produto), `metade` ('' inteira, `E` = posição A, `D` = posição B), `quantidade` (opcional) |
| `endereco_historico` | ações por endereço: GUARDOU, TIROU, QUANTIDADE, POSICAO, PRINCIPAL, SEPAROU, CRIOU, EXCLUIU (+ saldo zerado), com quantidade antes e depois |

## Separação e expedição

| Tabela | Guarda |
|---|---|
| `separacoes` | um pedido de venda do Bling: `itens` (o que separar), `vendidos` (como vendido), `lidos` (quanto já foi separado por produto), `status` (ABERTO, SEPARANDO, SEPARADO), quem e quando separou/conferiu, `transportadora`, `fora_da_lista` (saiu das situações depois de separado), `avisado` (já gerou notificação), `saiu_sem_wms`/`saiu_em`/`saiu_situacao` (saiu das situações sem ser separado pelo WMS; cancelado é apagado), `sem_endereco` (linhas confirmadas à mão sem endereço). Separados e saídos ficam 18 meses (548 dias) |
| `impressoes` | fila da bancada: `bancada`, `link` (etiqueta do Bling ou `melhorenvio:<id>`), `tipo` (ETIQUETA ou DANFE, com `dados`), `status` (PENDENTE, IMPRESSA), erro e tentativas |

## Recebimento

| Tabela | Guarda |
|---|---|
| `recebimentos` | uma NF-e de fornecedor: chave, número, fornecedor, CNPJ, `itens` (com produto ligado, fator, contado, guardado, lançado, ignorar) e `status` (CONFERINDO, CONCLUIDO) |
| `fornecedor_itens` | o que o WMS aprendeu: CNPJ + código do item do fornecedor → produto e fator |

## Comprar

| Tabela | Guarda |
|---|---|
| `vendas` | pedidos de venda dos últimos 12 meses: data, situação (12 = cancelado), itens, `lido` |
| `ritmo` | por produto: vendido em 30/90/365 dias e no mesmo período do ano passado, saída por dia, saldo, dias que dura, a caminho |

## Mudar o banco

1. Escreva a mudança em `sql/schema.sql` sempre com `if not exists` (nunca `drop` sem perguntar).
2. Cole só o trecho novo no SQL Editor do Supabase.
3. Tabela nova: ligue o RLS (`alter table ... enable row level security`) e não crie políticas.

## Backup

O plano gratuito do Supabase não tem backup diário para baixar. Por isso o GitHub faz uma cópia toda segunda-feira às 3h (`.github/workflows/backup.yml`).

A cópia tem todas as tabelas do WMS (esquema `public`) e sai em `wms-backup-AAAA-MM-DD.sql.gz.gpg`, criptografada com senha (AES-256; desde 30/11/2026, quando o repositório ficou público). Ela fica guardada por 90 dias na execução do GitHub Actions (aba **Actions** › "Backup do banco" › a execução › *Artifacts*). Como o repositório é público, qualquer conta do GitHub baixa o arquivo, mas sem a senha ele não abre. Sem o segredo `BACKUP_SENHA` o backup **não é feito**: ele nunca sai sem senha.

Para fazer na hora: Actions › "Backup do banco" › **Run workflow**.

**Ligar (uma vez, feito pelo admin):**
1. Supabase › botão **Connect** › **Session pooler** › copie a **URI** e troque `[YOUR-PASSWORD]` pela senha do banco. Se não souber a senha: Project Settings › Database › *Reset database password*.
2. GitHub › repositório › **Settings › Secrets and variables › Actions › New repository secret**. Nome: `SUPABASE_DB_URL`; valor: a URI do passo 1.
3. Outro segredo, nome `BACKUP_SENHA`: uma senha longa (12+ caracteres) que só vocês sabem. **Guarde num lugar seguro**, como um gerenciador de senhas. Sem ela nenhum backup abre.
4. Actions › "Backup do banco" › **Run workflow** e confira se terminou com ✓.

Se faltar o segredo, a execução falha com o aviso "Falta o segredo SUPABASE_DB_URL" e o GitHub manda e-mail.

**Restaurar** (num banco vazio, ou para olhar os dados): baixe o `.zip` do artifact, abra o `.gpg` com `gpg --decrypt wms-backup-AAAA-MM-DD.sql.gz.gpg > wms-backup.sql.gz` (pede a `BACKUP_SENHA`; no Windows, o Git Bash já tem o `gpg`), descompacte e rode `psql "<URI do banco de destino>" -f wms-backup-AAAA-MM-DD.sql`. **Nunca restaure por cima do banco em produção sem conversar antes**: a restauração recria as tabelas.

O backup não precisa guardar o estoque, que é do Bling.

## Limites do plano gratuito

- Banco: 500 MB. Uso em 24/11/2026: 17 MB. A `limpezaDiaria` do cron apaga impressões de mais de 60 dias, envios repetidos de mais de 7 dias, sessões vencidas, vendas de mais de 400 dias e pedidos da separação (separados ou que saíram sem passar pelo WMS) de mais de 18 meses. Com ~100 pedidos por dia são até ~55 mil linhas, umas dezenas de MB.
- Chamadas à função: 500 mil por mês. O cron gasta ~22 mil por mês. A Bancada chama a cada 3 s enquanto imprime, a cada 8 s no expediente, a cada 1 min fora dele (antes das 8h, depois das 19h, sábado depois das 13h e domingo) e a cada 30 s com a janela escondida.
- Tráfego de saída: 5 GB por mês.

Uma vez por mês, confira em organização WMS › **Usage**. Acima de 70%, reveja.
