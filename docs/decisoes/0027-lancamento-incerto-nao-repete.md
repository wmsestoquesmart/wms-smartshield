# 0027: Lançamento que pode ter entrado no Bling nunca é repetido sozinho
## Situação
Aceita (29/12/2026), pelo Eduardo, a partir da review do WMS de 29/12. Completa a [0015](0015-protecoes-contra-lancamento-em-dobro.md).
## Contexto
A review achou um buraco na 0015. Quando o Bling recebe um lançamento mas a resposta não volta direito (erro 5xx, conexão que cai, função do Supabase cortada no meio), o WMS tratava como "não foi" e deixava repetir. Os casos eram estes:
- **Aprovar contagem:** o Bling era chamado dentro da transação. Com erro, tudo era desfeito, a contagem voltava a "pendente" sem registro, e uma 2ª aprovação lançava a diferença de novo.
- **Saída e entrada do admin:** nada era gravado antes do Bling. A tela descartava o código do envio único ao receber o erro, então tocar de novo lançava outra vez.
- **Recebimento:** um item com erro voltava sozinho para a fila na rodada seguinte.
- **Brinde:** tudo ia ao Bling dentro de uma transação só. Se a função caísse no meio, o registro do que já tinha baixado sumia.
- **Erro de rede do Supabase (Deno):** vinha com um texto que a lista do "incerto" não reconhecia ("error sending request… connection closed").
## Decisão
- **Todo lançamento é gravado antes de ir ao Bling, fora da transação**, como LANCANDO, e só depois vira OK ou ERRO. Vale para a aprovação de contagem (o ajuste), a saída e a entrada diretas e cada item de brinde. A aprovação de saída/entrada e o Recebimento já faziam assim. Se a função cair no meio, o lançamento aparece como **Interrompido** em Aprovações › Erros para resolver.
- **Erro incerto:** 5xx, "Bling sem resposta" (a conexão caiu antes da volta), queda de rede, ou kit que não conseguiu desfazer. Ele nunca é repetido sozinho:
  - na **aprovação de contagem**, a contagem fica aprovada e o ajuste aparece em Erros para resolver ("Resolvido por fora" depois de conferir o saldo). Se o Bling **recusou** (erro 4xx, certo que não lançou), a contagem volta a esperar aprovação, sem ajuste gravado, como antes;
  - na **saída e na entrada**, o envio único guarda o erro: a mesma confirmação repetida responde "já foi tentado e pode ter entrado no Bling", e a tela não descarta o código;
  - no **Recebimento**, o item fica interrompido na hora e espera "Entrou no Bling" ou "Não entrou" de um admin;
  - no **brinde**, repetir não baixa o item de novo e avisa para conferir. Dois cliques ao mesmo tempo: o segundo espera o primeiro terminar.
- **Resposta própria do Supabase** (função cortada, sem `ok` nem `erro`): a tela trata como queda de rede e guarda o código.
- **Contagem nova:** se uma aprovação do mesmo produto está indo ao Bling, a contagem espera ela terminar antes de ler o saldo. Senão, veria o saldo de antes e acusaria a mesma diferença.
## Alternativas
- **Manter a trava durante a chamada ao Bling:** descartado. O registro feito dentro da transação some junto com ela, e é exatamente isso que permitia o dobro.
- **Tratar todo erro como incerto:** descartado. O "Saldo insuficiente" (400) é certo, e a pessoa precisa poder tentar de novo depois de liberar o saldo.
## Consequências
- O Bling simulado dos testes agora falha também "depois de lançar" (502 e queda de rede, `B.cairDepois`), e um teste cobre os quatro caminhos.
- Erros para resolver passa a mostrar também o ajuste de contagem incerto ou interrompido (aparece como a saída ou entrada que ele é, com o motivo "Contagem (falta/sobra)").

No código: `lancarRegistrado`, `comIncerto`, `ERRO_INCERTO`, `decidir`, `baixarBrinde`, `umaVez`, o `catch` do `concluirRecebimento` e `bling()` em `supabase/functions/wms/core.js`; `call()` em `web/index.template.html`.
