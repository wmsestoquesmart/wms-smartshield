# Primeiros passos

## Onde abrir

No computador, abra https://wms-smartshield.vercel.app no Chrome.

No celular (Android), use o app WMS. Baixe em https://wms-smartshield.vercel.app/WMS-Smart-Shield.apk ou, já dentro do WMS, em **Configurações › Baixar o app**. Na primeira vez o Android pede para permitir "instalar apps desconhecidos". Quando sai versão nova, o próprio app avisa ao abrir e oferece baixar e instalar.

## Entrar

1. Toque no seu nome (o último que entrou aparece primeiro).
2. Digite o seu PIN (4 a 6 dígitos). Com 6 dígitos ele entra sozinho.
3. 5 PINs errados bloqueiam aquele usuário por 5 minutos. Se continuar errando, o bloqueio aumenta: 10 erros seguidos bloqueiam por 1 hora e 20 por 24 horas. Para desbloquear na hora, um administrador abre o usuário em Administração › Usuários e salva de novo.
4. Se a internet cair no meio e aparecer "Sem conexão… pode ter ido", confira no histórico ou no Bling antes de repetir. Pode repetir sem medo: o WMS reconhece a repetição e não lança em dobro. Se o WMS não abrir, aparece **Tentar de novo** e ele tenta sozinho a cada 15 segundos.
4. A sessão dura 6 horas sem uso. Enquanto você usa, ela se renova.

Quem cria usuários e troca PIN é o admin, em **Administração › Usuários**. Sempre precisa existir pelo menos um admin ativo.

## Quem pode o quê

| | Operador | Admin |
|---|---|---|
| Separar, conferir, guardar e tirar produtos dos endereços, contar | sim | sim |
| Saída rápida e entrada rápida | sim, mas vai para aprovação | lança direto no Bling |
| Aprovar contagens, saídas e entradas | não | sim |
| Entrada e acerto de saldo, Comprar, Indicadores, Administração | não | sim |
| Criar endereços; excluir endereços e imprimir etiquetas | não (o admin pode liberar cada um em Usuários) | sim |
| Dar entrada no Bling de um recebimento | não | sim |

## Menu

No celular, a barra de baixo tem Início, Separar, Contagem, Endereços e Mais (com o resto). No computador (janela com 1.100 px de largura ou mais) o menu fica fixo à esquerda e as telas abrem em colunas; numa janela menor a tela fica como no celular, centralizada (03/12/2026).

- **Início:** pedidos para separar, aprovações pendentes (admin), os números dos últimos 7 dias e as últimas movimentações. O cartão **Pedidos para separar** também avisa, em vermelho, quando uma bancada está com problema, com a causa de cada uma ("Bancada 1 sem sinal há 5 min" = a tela Bancada está fechada; "Bancada 2: 1 impressão parou de tentar" = abra a Separação para tentar de novo ou tirar da fila; "Bancada 1 parada há 5 min" = a fila não anda) e quantos pedidos conferidos têm pendência, e, em amarelo, quantos pedidos estão "esperando produto"; tocar no cartão abre a Separação, onde fica o detalhe (02/12/2026). Os números (pedidos separados por dia, tempo médio por pedido, contagens certas e endereços ocupados) aparecem para quem tem acesso aos Indicadores. Em **Ver todas**, o botão **Filtros** mostra só as movimentações de Hoje, ou dos dias que você escolher em **Escolher os dias…** (abre um calendário: toque no primeiro dia e depois no último; os dois contam), e separa saídas de entradas. Esse calendário é o mesmo em todo filtro de período do WMS: históricos de saídas, de entradas e de contagens, Todos os separados e Indicadores (02/12/2026). O admin vê também a linha "Ontem: 62 de 98 pedidos passaram pelo WMS (63%)", que fica amarela abaixo de 80%; tocar nela abre o bloco Uso do WMS dos Indicadores. A contagem do dia fica no menu Contagem.
- Separação, Saída rápida, Entrada rápida (operador) ou Entrada e saldo (admin), Endereços, Produtos. Recebimento e Contagem do dia aparecem para o admin e para quem tiver essas telas ligadas em Administração › Usuários (03/12/2026).
- Só para admin: Comprar, Indicadores, Aprovações, Administração.
- Configurações e Sair ficam no fim do menu. **Sair** também tira o celular da lista dos avisos de pedido novo, até alguém entrar de novo nele (03/12/2026).

## Quem está usando e trocar de pessoa (03/12/2026)

- O nome (e a inicial) de quem está usando aparece no topo da tela, ao lado do botão de tema. No celular estreito aparece só a bolinha com a inicial.
- Tocar nele mostra **Trocar de pessoa**: sai da conta e abre a lista de nomes para a próxima pessoa entrar com o PIN dela. Tudo o que é separado, conferido ou lançado fica no nome de quem está no topo, então troque sempre que passar o celular para outra pessoa.
- **Celular compartilhado:** o administrador pode fazer o aparelho pedir o PIN de novo depois de um tempo sem ninguém tocar nem bipar (Configurações › Celular compartilhado: Não pedir, 10 min, 30 min ou 1 hora; vale só para aquele aparelho). No celular fixo no WMS (quiosque) já começa em 30 minutos. Se a mesma pessoa entrar de novo, volta ao pedido em que estava, mesmo que outra pessoa tenha usado o celular no meio. Quem entra depois começa do zero: não vê janela que a anterior deixou aberta e, na conferência, bipa e confirma o brinde de novo.

## Voltar, recarregar e internet (03/12/2026)

- O **Voltar** do navegador (Chrome no PC ou no celular) e o voltar do Android voltam uma tela dentro do WMS, como a seta do topo. Com uma janela ou a câmera aberta, o Voltar só fecha ela. No Início, o Voltar sai do WMS.
- Se a página recarregar (ou o celular pedir o PIN) no meio de uma **separação** ou de uma **conferência**, ao entrar de novo o WMS reabre o mesmo pedido, e na conferência os bipes já feitos continuam marcados. Vale para a mesma pessoa, por até 12 horas.
- **Sem internet:** quando o aparelho fica sem rede (ou o WMS não consegue falar com o servidor duas vezes seguidas; servidor só demorando não conta), aparece uma faixa vermelha embaixo do cabeçalho, sem cobrir a tela: "Sem internet · o que você vê pode estar desatualizado". Ela some sozinha quando a conexão volta. Os históricos (saídas, entradas, contagens) que não carregarem mostram o motivo e **Tentar de novo**.

## Configurações (de cada aparelho)

O que se escolhe aqui vale só para o aparelho em que foi escolhido.

- Tema claro ou escuro. (A escolha da cor dos botões saiu em 03/12/2026: todos os aparelhos usam o laranja da Smart.)
- **Bancada de expedição:** 1 ou 2. O celular confere na bancada escolhida, e a etiqueta sai no PC dessa bancada.
- **Usar este computador para imprimir as etiquetas:** transforma o PC na tela Bancada (ver [Separação e expedição](02-separacao-e-expedicao.md#bancada-impressão)).
- **Bipes e leitor:**
  - **Som nos bipes** (vem ligado): bip curto quando a leitura dá certo, som grave duplo quando dá errado e três notas subindo quando o pedido fica pronto (separação completa, conferência concluída, entrada do recebimento feita). **Ouvir os sons** toca os três para conhecer. No celular, o som sai depois do primeiro toque na tela (regra do Android e do iPhone).
  - **Este aparelho tem leitor:** para celular com leitor de código de barras (embutido ou Bluetooth). O campo de leitura fica sempre pronto para o bipe, sem abrir o teclado. Para digitar, toque no campo e o teclado aparece.
- **Aviso de pedido atrasado:** permite a notificação do aparelho.
- **Celular compartilhado** (só o administrador vê): depois de quanto tempo sem uso o aparelho pede o PIN de novo (ver acima).
- **Baixar o app.**

## Bipes e avisos

- O leitor vale mesmo sem tocar no campo antes: se o cursor não está em nenhum campo, o WMS reconhece o bipe (o leitor digita muito rápido e termina com Enter) e põe o código no campo de leitura da tela. Digitar com a mão continua precisando tocar no campo. Se uma tecla do leitor atrasa no meio do código (Bluetooth), o WMS não usa o pedaço que chegou: toca o som de erro e avisa "Leitura incompleta: bipe de novo". Bipe que não acha nada (Saída, Entrada, Endereços) também toca o som de erro. Notificação de pedido novo não apaga um aviso de erro que está na tela.
- Depois de cada bipe, certo ou errado, o campo fica vazio para o próximo. No computador o cursor volta sozinho para ele.
- Cores (03/12/2026): **verde** = pronto ou deu certo (pedido separado, item conferido, aviso de sucesso); **laranja** = o botão principal e o que está escolhido; **vermelho** = erro; **amarelo** = atenção.
- Aviso verde (deu certo) some sozinho. Aviso vermelho (erro) **fica** até você tocar nele ("Tocar para fechar") ou até o próximo bipe certo.
- Com uma janela aberta (por exemplo, "Guardar" no recebimento), o aviso aparece por cima dela, não escondido atrás.
