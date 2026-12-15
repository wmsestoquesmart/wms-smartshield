# 0018: Com máquina de recorte, a nota e a etiqueta saem sempre pelo pedido da máquina

## Situação
Aceita (02/12/2026), pelo Eduardo. Completada pela [0026](0026-nota-da-maquina-sem-pedido.md): a máquina normalmente só tem nota, sem pedido.

## Contexto
Quem compra a máquina sai com duas notas feitas juntas: a da máquina (R$ 2.500 ou R$ 5.997, um item só, "MAQUINA DE RECORTE") e a das películas e acessórios. O frete está no pedido da máquina.

Em 02/12/2026 o pedido #10960 (películas e acessórios) foi conferido e saiu só a DANFE dele. O pedido da máquina da mesma cliente nunca entrou no WMS: ele fica "Atendido" no Bling, e dessa situação o WMS só busca vendas dos últimos 3 dias. Sem ele na lista, a pergunta "Mesma caixa?" não apareceu.

## Decisão
Ao conferir e ao concluir um pedido, o WMS procura no Bling o pedido da máquina do mesmo cliente (mesmo cadastro, venda com até 3 dias de diferença, não cancelado, item único "MAQUINA DE RECORTE"). Se existe, a etiqueta de envio e a DANFE saem **sempre** por ele, em qualquer transportadora. O pedido das películas não imprime nada.

- A conferência avisa antes: "Máquina de recorte junto: pedido #N".
- Transportadora sem etiqueta de envio (Braspress etc.): sai só a DANFE, a da máquina.
- Se o pedido da máquina está na lista e é conferido junto ("Sim, mesma caixa"), a impressão também é a dele, sem tentar a etiqueta do outro.
- A situação do pedido da máquina no Bling não é mexida quando ele está fora da lista.
- A máquina que já saiu (pedido já conferido ou já impresso pelo WMS) não é usada de novo numa compra seguinte do mesmo cliente.
- O valor (2.500 ou 5.997) serve de desempate; quem decide é o item único "MAQUINA DE RECORTE".
- Shopee e Mercado Livre ficam de fora: cada pedido sai com a etiqueta dele.

## Alternativas
- **Achar o pedido do frete tentando a etiqueta de cada um** (como era): descartado. Só funciona com os dois pedidos na lista, e o das películas pode ter etiqueta própria.
- **Trazer o pedido da máquina para a lista da separação**: descartado por ora. Obrigaria a separar e bipar a máquina e mudaria a busca dos pedidos.

## Consequências
Cada conferência de pedido que não é de marketplace faz de duas a seis consultas a mais ao Bling (cerca de 1 a 2 segundos), junto com a leitura do brinde. Se o Bling estiver fora do ar, a conferência segue pelo pedido aberto, como antes.

No código: `maquinaDoPedido`, `soMaquina`, `finalizarPedido` e `brindeDoPedido` em `supabase/functions/wms/core.js`.
