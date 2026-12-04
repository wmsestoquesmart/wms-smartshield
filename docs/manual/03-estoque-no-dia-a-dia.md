# Estoque no dia a dia

O saldo oficial é o do Bling. Tudo o que muda quantidade no Bling passa pelas telas abaixo, e o que um operador lança espera um admin aprovar.

## Película (filme) é sempre em caixas

O filme para recorte (SKU que começa com FPR) aparece sempre como a caixa dele, com o nome da caixa (ex.: "CAIXA DE PELÍCULA PARA CELULAR BÁSIC - FOSCO 50UN") e a quantidade em caixas com vírgula: 1,2 cx (30 filmes). Procurar pela caixa ou pelo filme acha o mesmo item. Ao digitar a quantidade, escolha **Caixas** (pode usar vírgula: 0,2) ou **Filmes**. No Bling, a baixa e a entrada são sempre em filmes.

## Saída rápida

Serve para o que sai do estoque sem documento no Bling: uso interno, perda, demonstração, brinde avulso ou outro.

> **Nunca** use para itens que já estão numa nota fiscal ou pedido de venda. O Bling já baixa esses, e lançar aqui baixa em dobro.

1. Busque o produto (nome, SKU ou código de barras).
2. Quantidade e motivo. O motivo "Outro" exige observação. Desde 03/12/2026 o motivo começa sempre sem nada marcado: escolha a cada saída (o celular não repete mais o motivo da última vez, para o relatório de saídas por motivo não ficar errado).
3. Confirmar.
   - Do admin, vai direto para o Bling.
   - Do operador, fica pendente em Aprovações e só vai para o Bling quando um admin aprovar. Se for recusada, aparece como recusada: toque em "recusado" para ver quem recusou e o motivo (03/12/2026).
   - **Lançou errado?** (03/12/2026) Enquanto espera aprovação, a linha do histórico tem o botão **Cancelar** (só para quem lançou e para o admin). O WMS pede confirmação; cancelada, ela sai de Aprovações, aparece no histórico como "cancelado" (com quem e quando, ao parar o dedo/mouse em cima) e nada muda no estoque. Depois é só lançar de novo do jeito certo. Já aprovada (foi para o Bling) ou recusada não dá mais para cancelar.
   - Em Aprovações, duas saídas (ou entradas) do mesmo produto, da mesma pessoa, no mesmo dia, ganham o aviso **Parece repetida**, para o admin não aprovar as duas e baixar em dobro.
   - Quem vê o saldo do Bling também vê quanto está livre. O que está reservado para pedidos de venda em aberto o Bling não deixa tirar.
   - Antes de aceitar a saída (de admin ou de operador), o WMS confere no Bling se a quantidade cabe no saldo livre (caixa: nos filmes). Se não cabe, a saída é recusada na hora e nada fica pendente. Quem não vê o saldo recebe só "O Bling não deixa tirar agora: há pedidos de venda reservando este produto." (sem números, por causa da contagem cega); quem vê o saldo recebe quantos estão livres.

O histórico de saídas fica na própria tela (o admin vê o de todos, com quem fez). O botão **Filtros** do histórico escolhe o período: todas, hoje, últimos 7, 30 ou 90 dias (o celular lembra a escolha), ou **Escolher os dias…**, que abre um calendário: toque no primeiro dia e depois no último (os dois contam; para um dia só, toque duas vezes nele; até 1 ano; dia depois de hoje não dá). O botão passa a mostrar a faixa, como "23/11 a 02/12". A faixa de dias não fica guardada: ao abrir a tela de novo, volta o período de antes. Erro do Bling aparece como um X. Toque nele para ver o motivo (sem números para quem não vê o saldo) e o que fazer, conforme o caso (03/12/2026):

- saída ou entrada rápida: nada mudou no estoque; o admin pode tentar de novo em Aprovações › Erros para resolver;
- acerto de saldo: refaça em Entrada e saldo;
- brinde do pedido: refaça na Separação, em "conferidos com pendência";
- entrada do Recebimento: abra a nota e toque em "Dar entrada no Bling" de novo;
- erro no meio do lançamento (o Bling caiu ou a conexão caiu): **o Bling pode ter lançado mesmo assim**; confira o saldo no Bling antes de repetir.

No histórico de saídas, **Ver mais** mostra as mais antigas, de 50 em 50 (até 1.000 linhas); quando não veio tudo, o fim da lista diz "Mostrando 50 de 230" (03/12/2026: antes parava em 100 sem avisar).

**Procurar produto** (04/12/2026): o campo no alto do histórico de saídas mostra só as saídas de um produto. Digite parte do nome ou do SKU (ex.: "limpatela" ou "LIMPATELA500"); maiúscula e acento não importam, e com mais de uma palavra todas precisam aparecer. Junto com o período do Filtros, responde "quanto de LIMPATELA saiu neste trimestre". O "Mostrando N de M" e o **Ver mais** passam a contar só as saídas achadas.

Lançamento que ficou parado no meio (a conexão caiu depois da aprovação) aparece como **"não confirmado"** em vez do X: ninguém sabe se o Bling lançou. Não lance de novo; o admin confere no Bling e resolve em Aprovações › Erros para resolver ("Interrompido"). Enquanto está sendo lançado aparece "lançando…". Erro resolvido por fora aparece como "resolvido".

Na caixa de película, a baixa cai nos filmes (caixas × filmes por caixa), porque a caixa não tem estoque próprio no Bling (é montada com os filmes). Na tela, desde 03/12/2026, o WMS diz assim: "A caixa não tem estoque próprio" / "Este conjunto não tem estoque próprio: escolha qual peça dele lançar", em vez de "estoque virtual", "kit" e "componente".

## Entrada rápida (operador)

É a saída ao contrário: soma no estoque e espera a aprovação de um admin. Enquanto espera, quem lançou pode **Cancelar** no histórico, como na saída.

## Entrada e saldo (admin)

- **Entrada:** soma no Bling com motivo (compra, devolução, produção ou outro com observação). Caixa de película entra nos filmes.
- **Acertar saldo:** você informa o total certo e o WMS lança só a diferença. Se o saldo do Bling mudou desde que a tela mostrou (uma venda no meio), ele recusa e pede para conferir de novo. Caixa de película não tem acerto: acerte o filme. Desde 03/12/2026 o acerto **pede o motivo** (Inventário / conferência, Avaria achada, Erro de lançamento ou Outro, que pede explicação), que vai na observação do Bling e no histórico, e **vale como contagem**: o produto fica como contado hoje na Contagem do dia (sai da recontagem). Se o total digitado já é igual ao Bling, nada é lançado, mas o produto também fica como contado hoje. Se o produto tinha uma contagem esperando aprovação, ela sai de Aprovações (o acerto já resolveu o saldo).

Entrada e acerto não mexem na quantidade das prateleiras (essa fica em Endereços › Prateleiras).

O histórico de entradas (e de acertos, para o admin) fica embaixo da tela. O botão **Filtros** escolhe o período: todas, hoje, últimos 7, 30 ou 90 dias (o celular lembra a escolha), ou **Escolher os dias…**, com o mesmo calendário do histórico de saídas (primeiro e último dia, os dois contam). **Ver mais** mostra as mais antigas, de 50 em 50 (até 1.000 linhas); quando não veio tudo, o fim da lista diz "Mostrando 50 de 230" (03/12/2026: antes parava em 100 sem avisar). O campo **Procurar produto** (04/12/2026) funciona como no histórico de saídas: nome ou SKU, sem diferença de acento.

## Produtos

Lista dos produtos com a quantidade do Bling lida na hora, o endereço principal e busca. Filtros: todos do Bling ou só os ativos no WMS; Todos / Com estoque / Zerados. No computador a lista fica em grade.

A quantidade só aparece para quem tem a permissão **Ver o saldo do Bling** (admin sempre tem). Para os outros, a lista mostra nome e endereço, e a correção vai para aprovação sem mostrar o número do Bling, para a contagem continuar cega.

A caixa de película aparece pelo filme, com o nome da caixa e a quantidade em caixas (e em filmes). Outros conjuntos (kits) não aparecem na lista: aparecem as peças deles. A quantidade é o saldo físico total do Bling (todos os depósitos), como a lista do próprio Bling. Tocar no produto abre o detalhe:

- **Corrigir quantidade:** você informa o que contou. Vira uma contagem e vai para Aprovações; o Bling só muda quando o admin aprova.
- **Nome no WMS** (só admin, 01/12/2026): troca o nome que aparece em todas as telas do WMS, para quando o nome do Bling é comprido e esconde o que importa (ex.: "Tapete - Grande" e "Tapete - Pequeno"). O cadastro do Bling não muda, e sincronizar os produtos não desfaz o nome. Apagar o nome e salvar volta ao nome do Bling.
- **Dar saída:** abre a Saída rápida já com o produto.

## Valores em reais

O WMS mostra o valor do produto (custo do fornecedor no Bling; sem custo, o preço de venda) só nas telas dele. Todo lançamento no Bling vai com valor zero, para não mexer no custo médio. Veja [decisão 0006](../decisoes/0006-lancamentos-com-valor-zero.md).
