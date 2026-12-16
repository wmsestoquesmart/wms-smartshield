# 0026: A máquina de recorte é achada pela nota, porque ela não tem pedido de venda

## Situação
Aceita (15/12/2026), pelo Eduardo. Completa a [0018](0018-nota-e-etiqueta-pelo-pedido-da-maquina.md).

## Contexto
A nota da máquina é feita direto no Bling (remessa de bens para contrato, um item só), sem pedido de venda. A 0018 procurava o **pedido** da máquina, que normalmente não existe. No pedido #11220, o WMS imprimiu a DANFE dos acessórios (nota 11592) e não a da máquina (nota 11593), sem avisar.

## Decisão
Ao conferir e ao concluir, se o cliente não tem pedido da máquina, o WMS procura a **nota** dela: mesmo CPF/CNPJ (ou mesmo cadastro), só o item "MAQUINA DE RECORTE", emitida de 3 dias antes da venda até hoje (no máximo 20 dias depois), não cancelada e ainda não impressa pelo WMS. Achou: a DANFE que sai é a dela.

- A conferência avisa antes: "Máquina de recorte junto: nota N".
- Só notas emitidas a partir de 15/12/2026 (pedido do Eduardo no mesmo dia): as de antes são de máquinas já enviadas. Digitada, a nota antiga continua valendo.
- A pessoa pode recusar ("A máquina não vai nesta caixa"): nota impressa à mão pelo Bling o WMS não tem como saber que já saiu.
- O Concluir usa exatamente a nota mostrada na conferência, e ela fica marcada como usada no pedido, mesmo sem imprimir (Cidade, nota não autorizada).
- Nota que pertence a um pedido de venda do cliente não é pega como solta.
- A transportadora é a do pedido conferido. A etiqueta de envio é a da nota da máquina (Melhor Envio ou Bling) ou, sem ela, a do pedido. Envio dos Correios feito na nota (#11203, 16/12/2026): o Bling entrega a etiqueta pelo id da nota no mesmo endereço da de pedido, mas só em ZPL (em PDF responde 404). A Bancada desenha esse ZPL (`zplDesenho`); comando desconhecido dá erro em vez de etiqueta pela metade.
- O campo para digitar aceita o número da **nota** da máquina e, se não houver nota da máquina com esse número, o do pedido da máquina. Número de pedido comum é recusado, porque nota e pedido têm numeração parecida.
- Se o Bling não responder à busca, o Concluir avisa que não conseguiu procurar, em vez de imprimir calado.
- Na Bancada e no "Imprimir de novo", a DANFE da máquina aparece com o número do pedido conferido.

## Alternativas
- **Procurar só a nota e esquecer o pedido**: descartado. Já houve máquina com pedido (#10960, A R PAIVA), e por ele também vem a etiqueta do Bling.
- **Pedir sempre o número à pessoa**: descartado. Depende de lembrar.

## Consequências
O Bling não filtra nota por cliente: o WMS lê as listas do período, de 100 em 100 (uns segundos a mais em pedido que não é de marketplace).

No código: `notaDaMaquina`, `maquinaDoPedido`, `maquinaPorNumero` e `idNota` em `supabase/functions/wms/core.js`.
