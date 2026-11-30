# 0015: Proteções contra lançamento em dobro e saldo só com permissão

## Situação
Aceita

## Data
2026-11-24

## Contexto
Uma revisão do WMS inteiro (servidor, tela e dados de produção) achou caminhos em que o Bling podia receber o mesmo lançamento duas vezes:
- repetir depois de "Sem conexão" quando o servidor já tinha lançado;
- aprovar a mesma saída em dois aparelhos;
- aprovar duas contagens do mesmo produto;
- recebimento grande caindo no meio;
- kit com componentes lançado pela metade.

A revisão também viu que a aba Produtos mostrava o saldo do Bling para todo mundo, o que furava a contagem cega.

## Decisão
- Envio único: saída, entrada, contagem, correção, acerto, aprovação, concluir pedido e dar entrada do recebimento levam um código por confirmação (`_envio`, tabela `envios`). Repetir a mesma coisa depois de cair a internet devolve o resultado da 1ª vez.
- Aprovação de saída/entrada: o item passa de PENDENTE para LANCANDO antes de ir ao Bling, e só um aparelho consegue.
- Contagem: uma nova do mesmo produto substitui a pendente (SUBSTITUIDO). A aprovação é recusada se o produto teve ACERTO, AJUSTE ou contagem aprovada depois.
- Recebimento: um item por vez, gravado antes e depois do Bling. Nota grande é lançada em partes.
- Kit com vários componentes: se um falha, os que já foram são desfeitos.
- Concluir pedido já conferido não imprime de novo (para isso existe "Imprimir de novo").
- Brinde:
  - só conclui a conferência sabendo do brinde;
  - texto exato primeiro, senão o cadastro mais longo;
  - texto com menos de 4 letras só exato;
  - acima de 20 unidades não baixa;
  - cada item tem a sua chave.
- Bancada:
  - cada etiqueta é reservada pelo aparelho que vai imprimir;
  - parada, a fila é consultada a cada 8 s;
  - a tela só existe no computador.
- O saldo do Bling na aba Produtos só aparece para quem tem "Ver o saldo do Bling" (decisão do Danilo/Eduardo).
- PIN: o bloqueio cresce (5 erros: 5 min; 10: 1 h; 20: 24 h), e o admin desbloqueia salvando o usuário. O PIN do admin continua de 4 a 6 números (decisão do Danilo/Eduardo).
- Saldo zerado: não tira do endereço o produto guardado nas últimas 24 h. A caixa com menos de uma caixa inteira de filmes continua saindo do endereço (decisão do Danilo/Eduardo).

## Consequências
- O servidor confere a tela de cada ação (`TELA_DE_ACAO`), não só Saída, Entrada e Contagem.
- Limpeza diária no cron: impressões de mais de 60 dias, envios de mais de 7, sessões vencidas e vendas de mais de 400 dias.
