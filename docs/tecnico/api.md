# API do servidor

Tudo passa por uma URL só, `https://xxfingldqplbralrrvtt.supabase.co/functions/v1/wms` (a tela acrescenta `?forceFunctionRegion=us-east-1`). O roteamento está no fim de [`core.js`](../../supabase/functions/wms/core.js) (`api`, `apiExterna`, `tratar`).

## Tela: `POST {acao, dados, sessao}`

A resposta é `{ok: true, r}` ou `{ok: false, erro}`. `erro: 'SESSAO'` quer dizer sessão vencida.

**Públicas (sem sessão):** `estado` (situação geral: Bling conectado, números de produtos, configurações públicas), `primeiroAdmin` (só funciona sem nenhum usuário), `login`.

**Qualquer usuário logado**

| Área | Ações |
|---|---|
| Geral | `eu`, `catalogo`, `buscarProduto`, `produtoResumo`, `registrarDispositivo` |
| Saída e entrada | `saida`, `entrada`, `ultimosEstoque`, `minhasSaidas` |
| Contagem | `contagemDoDia`, `saldoAgora`, `registrarContagem` |
| Produtos | `listarProdutos`, `corrigirQuantidade`, `ritmoProduto` |
| Endereços | `enderecos`, `conteudoEndereco`, `vincularEndereco`, `desvincularEndereco`, `historicoEndereco`, `semEndereco`, `metadeEndereco`, `quantidadeEndereco`, `etiquetas` |
| Separação | `separacao`, `abrirSeparacao`, `separarLinha`, `concluirSeparacao`, `abrirLote`, `separarLote`, `atrasados` |
| Conferência e bancada | `acharPedido`, `brindeDoPedido`, `finalizarPedido`, `filaImpressao`, `arquivoEtiqueta`, `marcarImpressa`, `falhaImpressao`, `reimprimirEtiqueta` |
| Recebimento | `recebimentos`, `novoRecebimento`, `abrirRecebimento`, `ligarItem`, `contarRecebimento`, `guardarRecebimento` |

**Só admin**

| Área | Ações |
|---|---|
| Aprovações | `pendentes`, `decidir` (id de contagem, ou `M<id>` para saída/entrada de operador; `aprovar: true/false`) |
| Usuários e brindes | `usuarios`, `salvarUsuario`, `removerUsuario`, `brindes`, `salvarBrindes` |
| Configuração | `config`, `salvarConfig`, `urlBling`, `urlMe`, `situacoesVenda`, `salvarSituacoes`, `testarNotificacao` |
| Produtos | `produtosAdmin`, `marcarProdutos`, `sincronizar` (`etapa`: `inicio`, `lote`; a tela repete até `fim`) |
| Endereços | `gerarEnderecos`, `excluirEndereco`, `liberarSemSaldo` |
| Estoque | `saldoProduto`, `acertarSaldo` |
| Separação | `reabrirSeparacao` |
| Recebimento | `concluirRecebimento` (dá entrada no Bling), `excluirRecebimento` |
| Relatórios | `indicadores`, `vaiAcabar` (tela Comprar) |

## Externas: `GET ?action=...&token=...`

| Ação | Quem chama | Token | Faz |
|---|---|---|---|
| `cron` | pg_cron do Supabase (job `wms-pedidos`, a cada 2 min) | `config.CRON_TOKEN` | busca pedidos no Bling (pula se alguém atualizou há menos de 1 min), avisa pedido novo pelo Firebase e avança um passo do cálculo de Comprar |
| `ping` | extensão | da extensão | testa a conexão |
| `brinde` | extensão (`pedido`, `cliente`, `texto`) | da extensão | interpreta o texto (`, ; + / e`, quantidades `2x`, `x2`, `2un`), liga ao SKU pela tabela `brindes` e dá baixa. Idempotente por pedido + cliente + texto |
| `separacao` | extensão (`pedido`, `pedidoId`) | da extensão | diz se o pedido está SEPARADO, para travar ou liberar a conferência no Checkout |

## Outros GET

- `?code=&state=`: retorno do OAuth do Bling; `state` começando com `me` é do Melhor Envio. Responde 302 para a tela com `?bling=ok|erro&msg=` (ou `?me=`).
- `?baixar=apk`: 302 para o APK no site (o app abre isso no Chrome do celular).
- Sem parâmetros: `{ok: true, app: 'wms-smart-shield'}`.
