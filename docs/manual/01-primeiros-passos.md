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

No celular, a barra de baixo tem Início, Separar, Contagem, Endereços e Mais (com o resto). No computador o menu fica fixo à esquerda.

- **Início:** pedidos para separar, aprovações pendentes (admin), os números dos últimos 7 dias e as últimas movimentações. Os números (pedidos separados por dia, tempo médio por pedido, contagens certas e endereços ocupados) aparecem para quem tem acesso aos Indicadores. Em **Ver todas**, o botão **Filtros** mostra só as movimentações de Hoje e separa saídas de entradas. O admin vê também a linha "Ontem: 62 de 98 pedidos passaram pelo WMS (63%)", que fica amarela abaixo de 80%; tocar nela abre o bloco Uso do WMS dos Indicadores. A contagem do dia fica no menu Contagem.
- Separação, Recebimento, Saída rápida, Entrada rápida (operador) ou Entrada e saldo (admin), Contagem do dia, Endereços, Produtos.
- Só para admin: Comprar, Indicadores, Aprovações, Administração.
- Configurações e Sair ficam no fim do menu.

## Configurações (de cada aparelho)

O que se escolhe aqui vale só para o aparelho em que foi escolhido.

- Tema claro ou escuro e cor dos botões.
- **Bancada de expedição:** 1 ou 2. O celular confere na bancada escolhida, e a etiqueta sai no PC dessa bancada.
- **Usar este computador para imprimir as etiquetas:** transforma o PC na tela Bancada (ver [Separação e expedição](02-separacao-e-expedicao.md#bancada-impressão)).
- **Aviso de pedido atrasado:** permite a notificação do aparelho.
- **Baixar o app.**
