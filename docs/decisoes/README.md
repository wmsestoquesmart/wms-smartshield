# Decisões

Cada arquivo registra uma decisão: o contexto, o que foi decidido, o que ficou de fora e as consequências. Registro antigo não se apaga. Quando uma decisão mudar, escreva um novo e marque o antigo como "Substituída por NNNN".

Os registros 0001 a 0012 foram escritos em 23/11/2026, depois das decisões, a partir do histórico do git, das anotações do projeto e das conversas registradas. A data de cada um é a do commit que implementou a decisão. Quando as alternativas não foram anotadas na época, o texto avisa.

| Nº | Decisão | Situação |
|---|---|---|
| [0001](0001-bling-e-o-estoque-oficial.md) | O Bling é o estoque oficial; o WMS não guarda saldo | Aceita |
| [0002](0002-supabase-e-vercel.md) | Supabase (função + Postgres) e Vercel no lugar do Apps Script | Aceita |
| [0003](0003-core-sem-dependencia-de-plataforma.md) | Toda a lógica num `core.js` sem Deno nem Node | Aceita |
| [0004](0004-operador-nao-lanca-direto.md) | Saída e entrada de operador passam por aprovação | Aceita |
| [0005](0005-contagem-cega-e-aprovacao.md) | Contagem cega; toda diferença vai para aprovação; lança a diferença | Aceita (substitui o ajuste automático) |
| [0006](0006-lancamentos-com-valor-zero.md) | Lançamentos no Bling com valor zero | Aceita |
| [0007](0007-enderecamento.md) | Formato de endereço e posições A/B | Aceita |
| [0008](0008-separacao-pela-etiqueta-do-endereco.md) | Separar bipando a etiqueta do endereço, não o produto | Aceita |
| [0009](0009-expedicao-pelo-celular.md) | Conferência e etiqueta pelo celular no lugar do Checkout do Bling | Aceita |
| [0010](0010-app-android-capacitor.md) | App Android como casca (Capacitor) que abre a tela da Vercel | Aceita |
| [0011](0011-melhor-envio-por-token-pessoal.md) | Melhor Envio conectado por token pessoal | Aceita |
| [0012](0012-mesma-caixa.md) | Mesma caixa: só o pedido com frete imprime | Aceita |
| [0013](0013-produto-principal.md) | Produto principal: cópias de anúncio e kits aparecem pelo produto de verdade | Aceita |
| [0014](0014-filme-sempre-em-caixa.md) | Filme aparece sempre como caixa; a baixa continua em filmes | Aceita |
| [0015](0015-protecoes-contra-lancamento-em-dobro.md) | Proteções contra lançamento em dobro e saldo só com permissão | Aceita |
| [0016](0016-celular-fixo-no-wms.md) | Celular fixo no WMS: o app vira dono do aparelho (modo quiosque) | Aceita |
| [0017](0017-saida-de-operador-sempre-aprovada.md) | Saída rápida de operador sempre passa por Aprovações | Aceita |
| [0018](0018-nota-e-etiqueta-pelo-pedido-da-maquina.md) | Com máquina de recorte, a nota e a etiqueta saem sempre pelo pedido da máquina | Aceita |
| [0019](0019-extensao-do-checkout-aposentada.md) | Extensão do Checkout aposentada; a conferência é pelo celular | Aceita |
| [0020](0020-atraso-em-horas-de-expediente.md) | Atraso em horas de expediente; abrir o pedido não prende | Aceita |
| [0021](0021-aprovacao-com-contexto-e-recontagem-cega.md) | Aprovação da contagem com contexto e valor; recontagem cega; ninguém aprova o próprio lançamento | Aceita |
| [0022](0022-sem-estoque-fora-do-sem-endereco.md) | Produto sem estoque fica à parte em "Sem endereço" e volta ao lugar de antes | Aceita |
| [0023](0023-entrada-por-aparelho-conhecido.md) | Lista de nomes só em aparelho conhecido e bloqueio do PIN por aparelho | Aceita |
| [0024](0024-horarios-de-coleta.md) | Horários de coleta ordenam a Separação | Aceita |
| [0025](0025-alarme-do-horario-de-coleta.md) | Alarme (celular e tela) 30 e 10 min antes de cada horário de coleta, com som próprio | Aceita |
| [0026](0026-nota-da-maquina-sem-pedido.md) | A máquina de recorte é achada pela nota, porque ela não tem pedido de venda | Aceita |
| [0027](0027-lancamento-incerto-nao-repete.md) | Lançamento que pode ter entrado no Bling nunca é repetido sozinho | Aceita |
