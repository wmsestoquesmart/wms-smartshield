# Banco de dados

Fonte: [`sql/schema.sql`](../../sql/schema.sql). O script é idempotente (`create table if not exists`, `add column if not exists`) e pode ser rodado de novo. Todas as tabelas têm RLS ligado e nenhuma política.

O WMS **não guarda saldo oficial**: as quantidades por endereço são auxiliares e o saldo vem sempre do Bling.

## Acesso

| Tabela | Guarda |
|---|---|
| `usuarios` | nome, hash do PIN, `admin`, `ativo` |
| `sessoes` | token da sessão e quando expira |
| `tentativas` | erros de PIN por usuário e até quando está bloqueado |
| `config` | chave/valor: credenciais e tokens (Bling, Melhor Envio, Firebase, planilha), `SALT`, `CRON_TOKEN`, situações da separação, prazos de compra, produtos por dia etc. |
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
| `separacoes` | um pedido de venda do Bling: `itens` (o que separar), `vendidos` (como vendido), `lidos` (quanto já foi separado por produto), `status` (ABERTO, SEPARANDO, SEPARADO), quem e quando separou/conferiu, `transportadora`, `fora_da_lista` (saiu das situações depois de separado), `avisado` (já gerou notificação). Separados com mais de 30 dias são apagados |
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
2. Cole **só o trecho novo** no SQL Editor do Supabase.
3. Tabela nova: ligue o RLS (`alter table ... enable row level security`) e não crie políticas.
