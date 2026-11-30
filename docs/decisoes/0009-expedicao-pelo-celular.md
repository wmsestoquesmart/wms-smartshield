# 0009: Conferência e etiqueta pelo celular no lugar do Checkout do Bling

## Situação
Aceita

## Data
2026-11-18

## Contexto
A expedição conferia no Checkout do Bling, num PC fixo com leitor, com a extensão do Chrome travando brinde e separação. Separar no celular e depois ir até o PC conferir duplicava passos, e a etiqueta e a DANFE eram tiradas à mão.

## Decisão
- A conferência passa a ser feita no próprio celular ("Cheguei na bancada: conferir").
- Ao concluir, o servidor muda a situação no Bling, pega a etiqueta (Bling ou Melhor Envio), monta a DANFE simplificada, dá baixa do brinde e marca PEDIDO PRONTO na planilha.
- A impressão sai pelo PC da bancada aberto na tela **Bancada**, que lê a fila (`impressoes`) a cada 3 s. O Chrome com `--kiosk-printing` imprime sem abrir janela.
- A busca de pedidos ficou automática (cron a cada 2 min), com notificação de pedido novo.
- Se uma etapa falhar, vira aviso e a conferência não é desfeita.

## Alternativas
- Continuar no Checkout do Bling com a extensão: ainda dá, mas deixou de ser o caminho principal.
- Imprimir direto do celular: não ficou registrado se foi avaliado; a impressora térmica está ligada ao PC da bancada.

## Consequências
- O app do Bling precisa dos escopos Integrações Logísticas, Gerenciar situações dos Pedidos de Venda e Notas Fiscais.
- O PC da bancada precisa ficar aberto na tela Bancada.
- A DANFE 10 × 15 é montada pelo WMS a partir do XML, porque o Bling não gera esse formato pela API.
