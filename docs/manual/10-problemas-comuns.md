# Problemas comuns

| O que acontece | Por quê | O que fazer |
|---|---|---|
| A tela não carrega nada ou diz que o servidor não responde, depois de dias sem uso | O Supabase (plano grátis) pausa o projeto depois de 7 dias sem uso | Entrar no painel do Supabase, no projeto do WMS, e clicar em **Restore/Resume**. Com a busca automática de pedidos a cada 2 min, isso só acontece se o cron parar |
| "Bling ainda não conectado" ou erros de autorização do Bling | A conexão caiu ou um escopo novo foi ligado | Administração › Integrações › **Reconectar ao Bling** |
| Lançamento com um X vermelho | O Bling recusou (ex.: saldo insuficiente) | Tocar no X para ver o motivo |
| Comprar mostra "a caminho" zerado e um aviso | Falta o escopo Pedidos de Compra | Ligar o escopo no app do Bling e reconectar |
| Pedido não aparece na Separação | A situação do pedido não está marcada, ou o pedido é mais antigo que o limite de dias | Separação › Ajustes (engrenagem ao lado do título): conferir situações e dias |
| Concluí a conferência mas a etiqueta não saiu | O PC da bancada está fora da tela Bancada, o Chrome está sem `--kiosk-printing`, ou o Bling/Melhor Envio não entregou a etiqueta | A tela de pedido concluído diz se imprimiu ou se a bancada está sem sinal. O que falhou fica em Separação › Conferidos com pendência ("Tentar de novo"). Abrir a tela Bancada no PC ou usar "Mandar para a bancada 2"; se preciso, imprimir pelo Bling e marcar "Resolvido por fora" |
| A janela de impressão abre a cada etiqueta | O Chrome do PC da bancada não foi aberto com `--kiosk-printing` | Criar um atalho do Chrome com `--kiosk-printing` no fim do destino e deixar a térmica como impressora padrão do Windows |
| Produto não aparece na busca | Produto desligado no WMS, ou não sincronizado | Produtos › Ajustes (engrenagem ao lado do título): sincronizar e ligar |
| Faixa vermelha no Início: "O WMS perdeu a conexão com o Bling", "A busca automática de pedidos parou" ou "O Melhor Envio parou de responder" | A autorização caiu, o token venceu ou o projeto do Supabase foi pausado | Administração › Integrações: reconectar (ou colar token novo do Melhor Envio). Busca parada: abrir o painel do Supabase e reativar o projeto |
| Brinde não baixou | O texto do brinde não está ligado a um SKU | Separação › Ajustes › Brindes |
| Celular não recebe aviso de pedido novo | App sem permissão de notificação, ou conta do Firebase não configurada | Permitir notificação no Android; Separação › Ajustes › Pedidos e bancada › Mandar notificação de teste |
| Usuário bloqueado | 5 PINs errados naquele aparelho (10 seguidos: 1 hora; 20: 24 horas). "PIN travado" em Usuários com o aviso de aparelho que não é o dela = alguém errou fora do aparelho onde a pessoa entrou por último; nesse aparelho ela entra normal | Esperar, entrar por outro aparelho, ou o admin abre o usuário em Administração › Usuários e toca em **Destravar o PIN** |
| Tela de entrar pede para digitar o nome | O aparelho nunca entrou no WMS (ou os dados do navegador foram apagados) | Digite o nome como está no cadastro; depois de entrar, a lista de nomes volta a aparecer nele |
| "Sem conexão… pode ter ido" | A internet caiu depois de mandar | Conferir no histórico ou no Bling. Repetir a mesma coisa não lança em dobro |
| Contagem aprovada recusada com "já foi acertado depois" | O saldo do produto foi acertado ou contado de novo depois dessa contagem | Recusar e contar de novo |
| Não acho Contagem do dia ou Recebimento no menu | Desde 03/12/2026 essas telas não vêm ligadas para o operador | O admin liga em Administração › Usuários › O que pode ver e fazer |
