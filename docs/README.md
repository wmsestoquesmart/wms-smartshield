# Documentação do WMS Smart Shield

O WMS cuida do que acontece **dentro do estoque**: onde cada produto fica, a separação e a conferência dos pedidos, as contagens, as saídas sem nota e a chegada de mercadoria. O **Bling continua sendo o estoque oficial**: o WMS lê o saldo de lá e lança as entradas e saídas lá. Ele nunca guarda um saldo próprio.

- Tela: https://wms-smartshield.vercel.app (no computador, no navegador; no celular, pelo app WMS)
- Aplicativo Android: https://wms-smartshield.vercel.app/WMS-Smart-Shield.apk

## Manual da equipe (como usar)

Tudo num arquivo só para imprimir ou mandar: [Manual-do-WMS.pdf](Manual-do-WMS.pdf). Depois de mudar o manual, gere de novo com `python scripts/manual-pdf.py . docs/Manual-do-WMS.pdf`.

| Página | Para quem |
|---|---|
| [Primeiros passos](manual/01-primeiros-passos.md): entrar, instalar o app, menu, configurações | todos |
| [Separação e expedição](manual/02-separacao-e-expedicao.md): separar, lote, conferir na bancada, imprimir | todos |
| [Estoque no dia a dia](manual/03-estoque-no-dia-a-dia.md): saída rápida, entrada, produtos, corrigir quantidade | todos |
| [Contagem e aprovações](manual/04-contagem-e-aprovacoes.md) | todos (aprovar: admin) |
| [Endereços](manual/05-enderecos.md): onde fica, guardar, mapa, etiquetas | todos (criar e etiquetas: admin) |
| [Recebimento](manual/06-recebimento.md): chegada de mercadoria pela nota do fornecedor | todos (dar entrada: admin) |
| [Comprar e Indicadores](manual/07-comprar-e-indicadores.md) | admin |
| [Administração](manual/08-administracao.md): integrações, usuários, brindes, separação, regras | admin |
| [Extensão do Checkout](manual/09-extensao-do-checkout.md): caixa de envio, brinde, trava de separação | expedição |
| [Problemas comuns](manual/10-problemas-comuns.md): o que fazer quando algo não funciona | todos |

## Documentação técnica (como funciona por dentro)

| Página | Conteúdo |
|---|---|
| [Arquitetura](tecnico/arquitetura.md) | peças do sistema, onde cada uma roda, como os dados andam |
| [Banco de dados](tecnico/banco.md) | tabelas e o que cada uma guarda |
| [API do servidor](tecnico/api.md) | ações da tela, chamadas externas (extensão, cron) e retorno do OAuth |
| [Integrações](tecnico/integracoes.md) | Bling, Melhor Envio, Firebase, planilha PEDIDOS |
| [Testar e publicar](tecnico/publicar-e-testar.md) | build, testes, publicação do banco, do servidor, da tela, do app e da extensão |

## Decisões (por que é assim)

Os registros de decisão ficam em [decisoes/](decisoes/README.md). Cada um explica o que foi decidido, por quê e o que foi descartado. Antes de mudar uma regra de negócio, leia o registro dela.

## Outras fontes

- [`CLAUDE.md`](../CLAUDE.md): resumo completo das regras de negócio e da infraestrutura, usado pelo Claude Code. Quando o manual e o `CLAUDE.md` discordarem, o código decide; corrija o que estiver errado.
- [`docs/superpowers/specs/`](superpowers/specs/): desenhos detalhados de Comprar e Produtos.

## Como manter

- Mudou o jeito de usar uma tela: atualize a página do manual dela no mesmo commit.
- Mudou uma regra de negócio: atualize o `CLAUDE.md` e, se for uma decisão nova ou que substitui outra, escreva um registro em `docs/decisoes/` (não apague o antigo: marque como substituído).
- Para saber se uma página está desatualizada, compare a data do último commit dela com a do código que ela descreve (`git log -1 --format=%ad -- <arquivo>`).

## Mapa no Obsidian

`node scripts/obsidian.mjs` monta (ou atualiza) a pasta **WMS Smart Shield** no cofre do Obsidian deste computador: nota índice *Mapa do WMS*, mapa visual (*Mapa do WMS.canvas*), uma nota por tela, integração e tabela, ligadas entre si, e cópias do manual, do técnico e das decisões. A pasta é refeita a cada vez: anotações pessoais ficam fora dela. Rode de novo depois de mudar a documentação.
