# Problemas comuns

| O que acontece | Por quê | O que fazer |
|---|---|---|
| A tela não carrega nada ou diz que o servidor não responde, depois de dias sem uso | O Supabase (plano grátis) pausa o projeto depois de 7 dias sem uso | Entrar no painel do Supabase, no projeto do WMS, e clicar em **Restore/Resume**. Com a busca automática de pedidos a cada 2 min, isso só acontece se o cron parar |
| "Bling ainda não conectado" ou erros de autorização do Bling | A conexão caiu ou um escopo novo foi ligado | Administração › Integrações › **Reconectar ao Bling** |
| Lançamento com um X vermelho | O Bling recusou (ex.: saldo insuficiente) | Tocar no X para ver o motivo |
| Comprar mostra "a caminho" zerado e um aviso | Falta o escopo Pedidos de Compra | Ligar o escopo no app do Bling e reconectar |
| Pedido não aparece na Separação | A situação do pedido não está marcada, ou o pedido é mais antigo que o limite de dias | Administração › Separação: conferir situações e dias |
| Concluí a conferência mas a etiqueta não saiu | O PC da bancada está fora da tela Bancada, o Chrome está sem `--kiosk-printing`, ou o Bling/Melhor Envio não entregou a etiqueta | A tela de pedido concluído diz se imprimiu ou se a bancada está sem sinal. O que falhou fica em Separação › Conferidos com pendência ("Tentar de novo"). Abrir a tela Bancada no PC ou usar "Mandar para a bancada 2"; se preciso, imprimir pelo Bling e marcar "Resolvido por fora" |
| A janela de impressão abre a cada etiqueta | O Chrome do PC da bancada não foi aberto com `--kiosk-printing` | Criar um atalho do Chrome com `--kiosk-printing` no fim do destino e deixar a térmica como impressora padrão do Windows |
| Produto não aparece na busca | Produto desligado no WMS, ou não sincronizado | Administração › Produtos: sincronizar e ligar |
| Brinde não baixou | O texto do brinde não está ligado a um SKU | Administração › Brindes |
| Celular não recebe aviso de pedido novo | App sem permissão de notificação, ou conta do Firebase não configurada | Permitir notificação no Android; Administração › Separação › Mandar notificação de teste |
| Usuário bloqueado | 5 PINs errados (10 seguidos: 1 hora; 20: 24 horas) | Esperar, ou o admin abre o usuário em Administração › Usuários e salva de novo |
| "Sem conexão… pode ter ido" | A internet caiu depois de mandar | Conferir no histórico ou no Bling. Repetir a mesma coisa não lança em dobro |
| Contagem aprovada recusada com "já foi acertado depois" | O saldo do produto foi acertado ou contado de novo depois dessa contagem | Recusar e contar de novo |
| Extensão perdeu as configurações | Foi carregada de outra pasta | Ver [Extensão](09-extensao-do-checkout.md#atualizar-sem-perder-as-configurações) |
