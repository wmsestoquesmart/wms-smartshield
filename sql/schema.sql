-- WMS Smart Shield · banco de dados (Supabase / Postgres)
-- Rode uma vez no SQL Editor do projeto. Pode rodar de novo sem estragar nada.

create table if not exists usuarios (
  id         text primary key,
  nome       text not null,
  pin_hash   text not null,
  admin      boolean not null default false,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

create table if not exists sessoes (
  token      text primary key,
  usuario_id text not null references usuarios(id) on delete cascade,
  expira     timestamptz not null
);

create table if not exists tentativas (
  usuario_id text primary key,
  erros      int not null default 0,
  ate        timestamptz not null
);

create table if not exists produtos (
  id              text primary key,
  codigo          text not null default '',
  nome            text not null default '',
  gtin            text not null default '',
  gtin_embalagem  text not null default '',
  formato         text not null default 'S',
  tipo_estoque    text not null default '',
  componentes     jsonb not null default '[]',
  valor           double precision not null default 0,
  situacao        text not null default 'A',
  ultima_contagem timestamptz,
  visivel         boolean not null default false,  -- aparece na busca e na contagem do WMS (o admin escolhe)
  atualizado_em   timestamptz not null default now()
);
create index if not exists produtos_codigo on produtos (upper(codigo));
create index if not exists produtos_gtin on produtos (gtin);
alter table produtos add column if not exists visivel boolean not null default false;
-- Nome no WMS (01/12/2026): o admin troca o nome que aparece nas telas (ex.: "Tapete - Grande"); o Bling não muda.
-- nome = nome_wms quando preenchido; nome_bling guarda o nome do Bling (a sincronização atualiza só ele).
alter table produtos add column if not exists nome_wms text;
alter table produtos add column if not exists nome_bling text not null default '';

create table if not exists movimentos (
  id          bigserial primary key,
  data        timestamptz not null default now(),
  usuario     text not null default '',
  tipo        text not null,             -- SAIDA | BRINDE | AJUSTE
  motivo      text not null default '',
  codigo      text not null default '',
  nome        text not null default '',
  quantidade  double precision not null default 0,
  valor_unit  double precision not null default 0,
  valor_total double precision not null default 0,
  pedido      text not null default '',
  obs         text not null default '',
  chave       text not null default '',
  bling_ids   text not null default '',
  status      text not null default '',  -- OK | ERRO
  erro        text not null default ''
);
create index if not exists movimentos_data on movimentos (data);
create index if not exists movimentos_chave on movimentos (chave) where chave <> '';

create table if not exists contagens (
  id           text primary key,         -- AAAA-MM-DD-uuid
  data         timestamptz not null default now(),
  usuario      text not null default '',
  codigo       text not null,
  nome         text not null default '',
  saldo_bling  double precision not null default 0,
  contado      double precision not null default 0,
  diferenca    double precision not null default 0,
  valor_dif    double precision not null default 0,
  status       text not null,            -- OK | AJUSTADO AUTOMÁTICO | PENDENTE | APROVADO | REJEITADO | SUBSTITUIDO | ACERTO
  decidido_por text not null default '',
  decidido_em  timestamptz,
  obs          text not null default ''
);
create index if not exists contagens_status on contagens (status);

create table if not exists brindes (
  id         serial primary key,
  texto      text not null,
  codigo     text not null,
  quantidade int not null default 1
);

create table if not exists config (
  chave text primary key,
  valor text not null
);

-- Fase 2 · endereçamento. Endereço = Rua, Lado (LA esquerda / LB direita), Profundidade e Nível (altura).
-- Ex.: R1-LA-P2-3. O WMS guarda só ONDE o produto fica; a quantidade continua sendo a do Bling.
create table if not exists enderecos (
  codigo    text primary key,              -- R1-LA-P2-3
  rua       int  not null,
  lado      text not null check (lado in ('LA','LB')),
  prof      int  not null,
  nivel     int  not null,
  criado_em timestamptz not null default now()
);
-- ordem do caminho: anda pela rua, olha os dois lados em cada profundidade, de baixo para cima
create index if not exists enderecos_ordem on enderecos (rua, prof, lado, nivel);

create table if not exists produto_enderecos (
  produto_id text not null references produtos(id) on delete cascade,
  endereco   text not null references enderecos(codigo) on delete restrict,
  principal  boolean not null default false,  -- onde se pega no dia a dia; os outros são reserva
  criado_em  timestamptz not null default now(),
  usuario    text not null default '',
  primary key (produto_id, endereco)
);
-- Dois produtos na mesma prateleira (ex.: tablets metade/metade): '' = ocupa tudo, 'E' = metade esquerda, 'D' = metade direita.
alter table produto_enderecos add column if not exists metade text not null default '';
-- Posições (01/12/2026): a coluna guarda a LETRA da posição, de A até H ('' = ocupa a prateleira toda).
-- Antes era 'E' = A e 'D' = B; a conversão abaixo roda uma vez (só existe 'E'/'D' antiga enquanto o check velho existir).
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'produto_enderecos_metade_check' and pg_get_constraintdef(oid) like '%''E''%' and pg_get_constraintdef(oid) not like '%''H''%') then
    alter table produto_enderecos drop constraint produto_enderecos_metade_check;
    update produto_enderecos set metade = case metade when 'E' then 'A' when 'D' then 'B' else metade end where metade in ('E', 'D');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'produto_enderecos_metade_check') then
    alter table produto_enderecos add constraint produto_enderecos_metade_check check (metade in ('', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'));
  end if;
end $$;
-- Quantas posições o endereço tem (2 = A e B, o padrão; até 8 = A a H, ex.: R3-LB-P1-2 com 7 acessórios). Só o admin muda.
alter table enderecos add column if not exists posicoes int not null default 2 check (posicoes between 2 and 8);
-- Quanto tem do produto NAQUELE endereço (ex.: 175 caixas). Auxiliar: o saldo oficial é o do Bling.
-- null = não informado. A separação desconta; chegou a 0, o produto sai do endereço.
alter table produto_enderecos add column if not exists quantidade numeric;
create unique index if not exists produto_enderecos_um_principal on produto_enderecos (produto_id) where principal;
create index if not exists produto_enderecos_endereco on produto_enderecos (endereco);

-- Separação (Fase 2): pedidos do Bling nas situações "a separar". Cada linha é um produto físico
-- (kit virtual vira os componentes). O Checkout só libera a conferência de pedido SEPARADO.
create table if not exists separacoes (
  pedido_id    text primary key,                 -- id do pedido de venda no Bling
  numero       text not null default '',
  numero_loja  text not null default '',
  cliente      text not null default '',
  data         date,
  itens        jsonb not null default '[]',      -- [{produtoId, codigo, nome, qtd}]
  lidos        jsonb not null default '{}',      -- produtoId -> quantidade já separada
  status       text not null default 'ABERTO' check (status in ('ABERTO','SEPARANDO','SEPARADO')),
  usuario      text not null default '',
  iniciado_em  timestamptz,
  separado_em  timestamptz,
  criado_em    timestamptz not null default now()
);
create index if not exists separacoes_numero on separacoes (numero);
-- itens como foram vendidos (a caixa de película inteira, não os filmes): para escolher a caixa de envio
alter table separacoes add column if not exists vendidos jsonb not null default '[]';

-- Conferência na bancada (substitui o Checkout do Bling): quem conferiu e quando.
alter table separacoes add column if not exists conferido_em  timestamptz;
alter table separacoes add column if not exists conferido_por text not null default '';
-- transportadora / forma de envio do pedido (Bling: transporte; sem ela, a FORMA DE ENVIO da planilha). null = ainda não buscada
alter table separacoes add column if not exists transportadora text;
-- saiu das situações "a separar" no Bling (já foi tratado por lá, ex.: Checkout): não conta como atrasado
alter table separacoes add column if not exists fora_da_lista boolean not null default false;
-- já mandou a notificação de "pedido novo" (busca automática)
alter table separacoes add column if not exists avisado boolean not null default false;
-- saiu das situações "a separar" no Bling SEM ter sido separado pelo WMS (ex.: conferido direto no Checkout).
-- Antes era apagado; agora fica marcado, fora de todas as listas, para o indicador "Uso do WMS".
-- saiu_situacao: situação do Bling conferida depois (null = ainda não conferida). Cancelado é apagado.
alter table separacoes add column if not exists saiu_sem_wms   boolean not null default false;
alter table separacoes add column if not exists saiu_em        timestamptz;
alter table separacoes add column if not exists saiu_situacao  text;
-- linhas confirmadas à mão porque o produto não tem endereço (chave da linha -> quantidade)
alter table separacoes add column if not exists sem_endereco   jsonb not null default '{}';
create index if not exists separacoes_criado on separacoes (criado_em);
-- "Mesma caixa?": o mesmo cliente de verdade, não só o mesmo nome (03/12/2026). CPF/CNPJ (só números) e cidade/UF da entrega,
-- lidos do pedido no Bling. null = pedido antigo, buscado antes destas colunas (compara só o nome, como antes)
alter table separacoes add column if not exists cliente_doc    text;
alter table separacoes add column if not exists cliente_cidade text;
-- Textos de brinde da planilha que chegaram sem produto ligado na aba Brindes (para o admin ligar). Uma linha por texto.
create table if not exists brindes_sem_produto (
  chave         text primary key,                -- texto normalizado
  texto         text not null,
  vezes         int not null default 1,          -- em quantos pedidos apareceu
  ultimo_pedido text not null default '',
  ultimo_em     timestamptz not null default now()
);
alter table brindes_sem_produto enable row level security;
-- Fila de impressão das etiquetas de envio: o celular confere e a etiqueta sai no PC da bancada.
create table if not exists impressoes (
  id          bigserial primary key,
  criado_em   timestamptz not null default now(),
  bancada     int  not null default 1,
  pedido_id   text not null,
  numero      text not null default '',
  cliente     text not null default '',
  link        text not null,
  usuario     text not null default '',
  status      text not null default 'PENDENTE' check (status in ('PENDENTE','IMPRESSA')),
  impresso_em timestamptz
);
create index if not exists impressoes_fila on impressoes (bancada, status, id);
-- o que imprimir: a etiqueta de envio (PDF do Bling, em "link") ou a DANFE simplificada (montada do XML da nota, em "dados")
alter table impressoes add column if not exists tipo  text  not null default 'ETIQUETA';
alter table impressoes add column if not exists dados jsonb;
-- a bancada registra o motivo quando não consegue imprimir (e para depois de 3 tentativas, até pedirem de novo)
alter table impressoes add column if not exists erro       text not null default '';
alter table impressoes add column if not exists tentativas int  not null default 0;
alter table impressoes enable row level security;

-- Histórico de cada endereço: quem guardou, tirou, mudou quantidade/posição, separou (com o pedido) e quando.
create table if not exists endereco_historico (
  id          bigserial primary key,
  data        timestamptz not null default now(),
  usuario     text not null default '',
  acao        text not null,                    -- GUARDOU, TIROU, QUANTIDADE, POSICAO, PRINCIPAL, SEPAROU, CRIOU, EXCLUIU
  endereco    text not null,                    -- R1-LA-P2-3 (sem a letra A/B)
  produto_id  text not null default '',
  codigo      text not null default '',         -- SKU na hora (o produto pode mudar de nome depois)
  nome        text not null default '',
  qtd_antes   numeric,
  qtd_depois  numeric,
  obs         text not null default ''
);
create index if not exists endereco_historico_end on endereco_historico (endereco, id desc);
create index if not exists endereco_historico_prod on endereco_historico (produto_id, id desc);
alter table endereco_historico enable row level security;

create table if not exists oauth_states (
  state  text primary key,
  volta  text not null default '',       -- endereço da tela para voltar depois de autorizar
  criado timestamptz not null default now()
);

-- Ninguém de fora lê nem escreve nas tabelas: só o servidor (Edge Function "wms"),
-- que conecta direto no banco. RLS ligado e sem políticas = API pública bloqueada.
alter table usuarios     enable row level security;
alter table sessoes      enable row level security;
alter table tentativas   enable row level security;
alter table produtos     enable row level security;
alter table movimentos   enable row level security;
alter table contagens    enable row level security;
alter table brindes      enable row level security;
alter table config       enable row level security;
alter table oauth_states enable row level security;
alter table enderecos    enable row level security;
alter table produto_enderecos enable row level security;
alter table separacoes   enable row level security;

-- Recebimento conferido pela nota do fornecedor (XML da NF-e): conferir bipando, guardar no endereço sugerido e dar entrada no Bling.
create table if not exists recebimentos (
  id            serial primary key,
  chave         text not null unique,            -- chave de acesso da NF-e (44 dígitos)
  numero        text not null default '',
  serie         text not null default '',
  fornecedor    text not null default '',
  cnpj          text not null default '',
  emissao       text not null default '',
  valor         numeric not null default 0,
  itens         jsonb not null default '[]',     -- [{n, cprod, ean, desc, un, qtdNota, produtoId, fator, contado, guardado:[{endereco,qtd}], lancado, erro, ignorar}]
  status        text not null default 'CONFERINDO' check (status in ('CONFERINDO','CONCLUIDO')),
  usuario       text not null default '',
  criado_em     timestamptz not null default now(),
  concluido_em  timestamptz,
  concluido_por text not null default ''
);
-- o WMS lembra qual produto é cada item do fornecedor (e quantas unidades vêm em cada unidade da nota)
create table if not exists fornecedor_itens (
  cnpj       text not null,
  cprod      text not null,
  produto_id text not null,
  fator      numeric not null default 1,
  primary key (cnpj, cprod)
);
-- "Só conferi e guardei" (04/12/2026): a nota já tinha entrado no Bling como nota de entrada; o WMS fecha sem lançar nada.
-- concluido_por/concluido_em dizem quem fechou e quando; obs guarda o histórico (fechada sem lançar, reaberta para lançar).
alter table recebimentos add column if not exists sem_lancar boolean not null default false;
alter table recebimentos add column if not exists obs        text    not null default '';
alter table recebimentos     enable row level security;
alter table fornecedor_itens enable row level security;

-- Celulares com o app (token do Firebase Cloud Messaging) que recebem o aviso de pedido novo
create table if not exists dispositivos (
  token     text primary key,
  usuario   text not null default '',
  aparelho  text not null default '',
  criado_em timestamptz not null default now(),
  visto_em  timestamptz not null default now()
);
alter table dispositivos enable row level security;

-- Saída e entrada de operador: ficam PENDENTE até um admin aprovar (status PENDENTE | OK | ERRO | RECUSADO)
alter table movimentos add column if not exists produto_id text not null default '';

-- Vai acabar (21/11/2026): pedidos de venda do Bling (90 dias) para medir o ritmo de saída, e o resultado por produto
create table if not exists vendas (
  pedido_id  text primary key,          -- id do pedido de venda no Bling
  data       date,
  situacao   int not null default 0,    -- 12 = cancelado (não conta)
  itens      jsonb not null default '[]', -- [{id, codigo, q}] como vendido (kit virtual vira componentes na conta)
  lido       boolean not null default false
);
create index if not exists vendas_data on vendas (data);
create index if not exists vendas_fila on vendas (lido, data desc);
create table if not exists ritmo (
  produto_id text primary key,
  codigo     text not null default '',
  nome       text not null default '',
  q30        double precision not null default 0, -- unidades que saíram nos últimos 30 dias
  q90        double precision not null default 0, -- e nos últimos 90 (ou no histórico que há)
  por_dia    double precision not null default 0, -- o maior entre as duas médias
  saldo      double precision,                     -- saldo físico total no Bling
  dias       double precision,                     -- saldo / por dia
  atualizado timestamptz not null default now()
);
alter table vendas enable row level security;
alter table ritmo  enable row level security;
-- Comprar (21/11/2026): 12 meses de histórico, sazonalidade e o que está a caminho (pedidos de compra em aberto no Bling)
alter table ritmo add column if not exists q365    double precision not null default 0; -- saiu em 12 meses (ou no histórico que há)
alter table ritmo add column if not exists qsaz    double precision not null default 0; -- saiu no mesmo período do ano passado (até a compra chegar)
alter table ritmo add column if not exists caminho double precision not null default 0; -- em pedidos de compra em aberto

-- Medidas (23/11/2026): medida e peso de cada produto para o cálculo da caixa de envio e do peso (Administração › Medidas).
-- Somam-se ao cadastro padrão da extensão (extensao/src/catalog.json); o daqui vale mais.
create table if not exists medidas (
  sku           text primary key,        -- SKU em maiúsculas, sem espaços
  nome          text not null default '',
  c             int not null default 0,  -- comprimento em mm
  l             int not null default 0,  -- largura em mm
  a             int not null default 0,  -- altura em mm (0 em uma medida = objeto redondo)
  peso          int not null default 0,  -- gramas
  atualizado_em timestamptz not null default now(),
  atualizado_por text not null default ''
);
alter table medidas enable row level security;

-- Permissões por usuário (24/11/2026): telas e ações que um operador pode usar. null = padrão do operador. Admin pode tudo.
alter table usuarios add column if not exists permissoes jsonb;
-- famílias de transportadora que a pessoa vê na separação (Correios, Azul, Shopee…); null = todas (26/11/2026)
alter table usuarios add column if not exists transportadoras jsonb;
-- celular ligado ao usuário pelo id (o nome pode repetir ou mudar): a notificação respeita as transportadoras dele
alter table dispositivos add column if not exists usuario_id text;

-- Revisão de 24/11/2026: envio único (repetir depois de cair a internet não lança em dobro), impressão reservada por aparelho,
-- bloqueio do PIN que cresce, índices das consultas mais usadas.
create table if not exists envios (
  chave     text primary key,             -- código que a tela manda em cada confirmação
  acao      text not null default '',
  usuario   text not null default '',
  resposta  jsonb,                        -- resultado da 1ª vez (devolvido se a mesma chave chegar de novo)
  criado_em timestamptz not null default now()
);
alter table envios enable row level security;
alter table impressoes add column if not exists reservado_por text not null default '';
alter table impressoes add column if not exists reservado_em  timestamptz;
alter table tentativas add column if not exists total int not null default 0;
create index if not exists impressoes_bancada_criado on impressoes(bancada, criado_em);
create index if not exists produtos_sku_norm on produtos ((upper(replace(codigo,' ',''))));
create index if not exists movimentos_codigo_data on movimentos(codigo, data);
create index if not exists contagens_codigo on contagens(codigo, status);
create index if not exists endereco_historico_data on endereco_historico(data);

-- Erros para resolver (25/11/2026): saída ou entrada que o Bling recusou pode ser marcada "Resolvido por fora" em Aprovações
-- (status RESOLVIDO), com quem e quando.
alter table movimentos add column if not exists resolvido_por text not null default '';
alter table movimentos add column if not exists resolvido_em  timestamptz;
create index if not exists movimentos_status_data on movimentos(status, data);

-- Nada some depois do "Concluir" (26/11/2026): o que falhou (situação no Bling, etiqueta, DANFE, brinde, planilha) fica no pedido
-- até alguém "Tentar de novo" ou marcar "Resolvido por fora": [{id, tipo, msg, em, por, bancada, ..., resolvido?, resolvidoPor?, como?}].
alter table separacoes add column if not exists pendencias jsonb not null default '[]';
create index if not exists separacoes_pendencias on separacoes (conferido_em) where pendencias <> '[]'::jsonb;
-- quando a impressão voltou para a fila (imprimir de novo, mandar para a outra bancada): conta a espera a partir daí
alter table impressoes add column if not exists na_fila_em timestamptz;
-- impressão que não sai nunca (link vencido, envio não gerado) pode ser tirada da fila: vira pendência do pedido (26/11/2026)
alter table impressoes drop constraint if exists impressoes_status_check;
alter table impressoes add constraint impressoes_status_check check (status in ('PENDENTE','IMPRESSA','DESCARTADA'));
-- Faltou na prateleira (02/12/2026): a separação registra o que não tinha na prateleira. [{chave, produto_id, sku, nome, pedido, endereco,
-- pegou, faltou, por, em, contar: [SKUs que vão para a contagem do dia (caixa de película: o filme)]}]. Pedido com falta e ainda não
-- separado aparece como "Esperando produto" na lista da Separação.
alter table separacoes add column if not exists faltas jsonb not null default '[]';
-- Nota fiscal conferida antes da bancada (03/12/2026): ao abrir a conferência (ou quando o pedido fica separado) o WMS olha a nota
-- no Bling e guarda aqui {estado: ok|sem|pendente|erro, numero, msg, em, dados (a DANFE simplificada já lida, usada no Concluir)}.
alter table separacoes add column if not exists nota jsonb;
-- Abrir um pedido só para olhar não prende mais (03/12/2026): ele passa para "separando" na 1ª linha separada. Os que ficaram
-- "separando" só de abrir (nada separado e sem falta registrada) voltam para "a separar". Pode rodar de novo.
update separacoes set status = 'ABERTO', usuario = '', iniciado_em = null
 where status = 'SEPARANDO' and not saiu_sem_wms
   and not exists (select 1 from jsonb_each_text(lidos) x where x.value ~ '^[0-9.]+$' and x.value::numeric > 0)
   and faltas = '[]'::jsonb;
-- Reserva leve ao abrir (03/12/2026): quem abre o pedido para separar fica com ele por 10 min (renova a cada linha separada).
-- A lista mostra "Fulano abriu há N min" e o lote não marca sozinho os pedidos reservados por outra pessoa. O status não muda.
alter table separacoes add column if not exists aberto_por text not null default '';
alter table separacoes add column if not exists aberto_em timestamptz;
-- Aprovação da contagem com contexto (03/12/2026, decisão 0021): de onde veio a contagem (DIA = contagem do dia, RECONTAGEM,
-- FALTOU = faltou na separação, PRODUTOS = "Corrigir quantidade" da aba Produtos, ACERTO = acerto de saldo), o número da contagem
-- que esta substituiu ("contar de novo" com a anterior ainda em aprovação) e o motivo de quem mandou recontar.
-- O acerto de saldo também vira uma contagem (status ACERTO, já lançada), para a fila da contagem cíclica.
alter table contagens add column if not exists origem   text not null default '';
alter table contagens add column if not exists anterior double precision;
alter table contagens add column if not exists motivo_decisao text not null default '';
-- Quem fez a contagem que esta substituiu (03/12/2026): o cartão de Aprovações diz "antes: N, contado por Fulano" quando foi outra
-- pessoa, e nem quem contou nem quem foi substituído aprova a nova.
alter table contagens add column if not exists anterior_por text not null default '';
-- Lançamento interrompido (03/12/2026): quando a saída/entrada passou para LANCANDO (aprovada ou "tentar de novo"). Parada assim há
-- mais de 5 min (a função caiu no meio) aparece em Aprovações › Erros para resolver como "Interrompido: confira no Bling". Nunca relança sozinho.
alter table movimentos add column if not exists lancando_em timestamptz;
-- Entrada mais segura (03/12/2026, decisão 0023): o aparelho que entra com o PIN certo ganha um código guardado nele. Só aparelho
-- conhecido vê a lista de nomes na tela de entrar (os outros digitam o nome). O PIN errado trava o usuário só naquele aparelho
-- (aparelho desconhecido = '', conta à parte): quem tenta de fora não tranca a equipe. A tabela tentativas antiga deixa de ser usada.
create table if not exists aparelhos (
  token      text primary key,
  usuario_id text,
  criado_em  timestamptz not null default now(),
  visto_em   timestamptz not null default now()
);
alter table aparelhos enable row level security;
create table if not exists tentativas_pin (
  usuario_id text not null,
  aparelho   text not null default '',
  erros      int not null default 0,
  total      int not null default 0,
  ate        timestamptz not null default now(),
  primary key (usuario_id, aparelho)
);
alter table tentativas_pin enable row level security;
-- Aviso do horário de coleta (04/12/2026, decisão 0025): false = aviso de coleta desligado neste celular (Configurações › Notificações).
-- O WMS lê a coluna pelo jsonb: o aviso de pedido novo continua funcionando mesmo antes de rodar esta linha.
alter table dispositivos add column if not exists coleta boolean not null default true;
