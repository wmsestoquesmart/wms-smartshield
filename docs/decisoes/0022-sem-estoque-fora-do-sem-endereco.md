# 0022: Produto sem estoque fica à parte em "Sem endereço" e volta ao lugar de antes

## Situação
Proposta (03/12/2026), feita na verificação geral de 01/12/2026 (endereços). Falta o aceite do Danilo e do Eduardo. Muda a regra 10 do CLAUDE.md ("Precisa de endereço") e a lista "Sem endereço" de 26/11/2026.

## Contexto
Quando o saldo de um produto zera no Bling, ele sai sozinho de todas as prateleiras (regra 10). Com fornecedor na China, zerar é comum. Enquanto está zerado, o produto aparecia em Endereços › Sem endereço, no número do Início e nos Indicadores ("N produtos sem endereço"), embora não exista nada para guardar: o "faltam N" nunca chegava a zero. E quando a mercadoria chegava, o WMS não lembrava onde o produto morava e sugeria outra prateleira qualquer.

O WMS não guarda saldo próprio (decisão 0001) e a lista "Sem endereço" roda no Início e nos Indicadores: consultar o Bling a cada abertura deixaria as telas lentas.

## Decisão
- A lista "Precisa de endereço" continua a mesma, mas cada produto vem marcado **sem estoque** quando o saldo dele no último cálculo do Comprar (tabela `ritmo`, refeito a cada 30 minutos) é 0 ou menos.
- Em Endereços › Sem endereço, esses produtos ficam num grupo à parte, **Sem estoque no momento**, no fim da lista e sem sugestão de lugar. Eles não contam no "faltam N", no Início nem nos Indicadores. Quando o estoque chega (próximo cálculo), voltam para a lista de cima.
- Produto sem saldo no cálculo do Comprar (não vendeu em 12 meses, ou o Bling não devolveu) conta como **com estoque**: na dúvida, continua na lista.
- **Volta ao lugar de antes:** se a última mudança do produto nas prateleiras foi "tirado porque o saldo zerou no Bling" e aquele lugar ainda está vazio, ele é a sugestão no Sem endereço e no Recebimento ("onde ficava antes de zerar"). A lista mostra "ficava em …" mesmo quando o lugar já foi ocupado.

## Alternativas
- Não tirar o produto da prateleira quando zera (só marcar): mudaria a separação e o Mapa; fica para depois, se este jeito não bastar.
- Consultar o saldo no Bling ao abrir a lista: lento e gasta o limite de chamadas do Bling.

## Consequências
- O saldo usado pode estar até 30 minutos atrasado (a tela avisa).
- Nada muda no banco: usa as tabelas `ritmo` e `endereco_historico` que já existem.
