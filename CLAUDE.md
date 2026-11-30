# WMS Smart Shield — contexto para o Claude Code

Responda sempre em **português do Brasil**, direto e específico. Quem usa é o Danilo (CEO) e o Eduardo (admin do WMS). Eles não são programadores: explique o que muda na operação, não no código.

## O negócio

Smart Shield vende, para lojistas de celular, máquinas de corte de película e acessórios. Do estoque saem **filmes para recorte** (folhas avulsas), **caixas de película** com 25 ou 50 folhas, que no Bling são **kits virtuais**, e acessórios: espátulas, limpa-telas, tapetes, estufa UV, cabos, máquina.

- O **ERP é o Bling (API v3)**, e ele é o **estoque oficial**. O WMS nunca guarda saldo próprio: ele lê o Bling e lança entradas e saídas nele (`POST /estoques`).
- Volume: cerca de 100 pedidos por dia, uma estação de expedição e conferência no **Checkout do Bling** com leitor de código de barras.
- Uma **planilha Google "PEDIDOS"** controla a fase de cada pedido. A coluna `FASE` passa de `EXPEDIÇÃO` para `PEDIDO PRONTO`, e as colunas `BRINDES` e `FORMA DE ENVIO` também são usadas.

## Documentação

`docs/README.md` é o índice: manual da equipe (`docs/manual/`), documentação técnica (`docs/tecnico/`) e registros de decisão (`docs/decisoes/`, numerados 0001…). Ao mudar como uma tela funciona, atualize a página do manual dela no mesmo commit. Decisão nova ou que substitui outra: novo registro em `docs/decisoes/` (o antigo fica, marcado como substituído).

## O que existe neste repositório

| Pasta | O que é | Onde roda |
|---|---|---|
| `index.html`, `manifest.webmanifest`, `icon-*.png` | Tela do WMS (gerada, não edite à mão) | **Vercel**, em https://wms-smartshield.vercel.app (publica sozinha a cada push na `main`) |
| `web/index.template.html` | **Fonte** da tela | — |
| `supabase/functions/wms/core.js` | **Fonte** do servidor: toda a lógica, sem depender de Deno ou Node | — |
| `supabase/functions/wms/wrapper.ts` | Liga o core ao Postgres (`npm:postgres`, `SUPABASE_DB_URL`) e ao `Deno.serve` | — |
| `supabase/functions/wms/index.ts` | Arquivo único publicado (gerado = core + wrapper) | **Supabase Edge Function `wms`** |
| `sql/schema.sql` | Banco (idempotente, pode rodar de novo) | Supabase Postgres |
| `test/` | Testes: servidor com Postgres de verdade e Bling simulado; tela com Playwright | local |
| `extensao/` | Extensão do Chrome "Calculadora de caixa" v2.6.1 (detalhes abaixo) | Chrome do PC da expedição |
| `app/` + `.github/workflows/apk.yml` | App Android (Capacitor) que abre a tela da Vercel. O GitHub Actions monta, assina (chave no cache do Actions ou nos segredos `ANDROID_KEYSTORE`/`ANDROID_KEYSTORE_PASSWORD`) e publica em Releases a cada push em `app/` | celulares |
| `legado/apps-script-fase1/` | WMS antigo (Google Apps Script + planilha). **Substituído**, só para referência | — |
| `legado/planilha-pedidos/` | Apps Script da planilha PEDIDOS, que a extensão usa (lookup e marcar PEDIDO PRONTO) | Google |

Depois de mudar `core.js`, `wrapper.ts` ou `web/index.template.html`, **rode `scripts/build.sh`** para gerar `index.ts` e `index.html`.
O `build.sh` (via `scripts/colar.mjs`) também cola na tela o cálculo de caixa (`extensao/src/packer.js`) e o cadastro padrão de medidas (`extensao/src/catalog.json`): a separação mostra a caixa de envio (11 a 55) com a mesma regra da extensão. Também cola a tabela filme avulso → caixa de película (`DEFAULT_STRUCTURE` de `extensao/src/config.js`). **Medidas** (23/11/2026, Administração › Medidas, tabela `medidas`, só admin altera): medida e peso cadastrados no WMS somam-se ao cadastro padrão e valem mais; a tela guarda no aparelho (`wms_medidas`). A caixa 3D mostra o peso dos produtos (sem a caixa).

## Infraestrutura

- **Supabase:** projeto `xxfingldqplbralrrvtt` (org "WMS", plano Free, região **us-east-1**).
  - Função `wms` com **Verify JWT desligado**. O WMS tem login próprio por PIN, e o retorno do Bling e a extensão não mandam chave do Supabase.
  - A tela chama `.../functions/v1/wms?forceFunctionRegion=us-east-1`. Isso faz a função rodar ao lado do banco: cerca de 0,5 s por chamada em vez de 3 s.
  - Todas as tabelas têm **RLS ligado e nenhuma política**: a API pública fica bloqueada e só a função (conexão direta) lê e grava.
  - O plano Free **pausa o projeto depois de 7 dias sem uso**.
  - **Backup:** o Free não tem backup para baixar. O GitHub Actions (`.github/workflows/backup.yml`) faz `pg_dump` do esquema `public` toda segunda às 3h e guarda como artifact por 90 dias; precisa dos segredos `SUPABASE_DB_URL` (URI do Session pooler) e `BACKUP_SENHA` (o arquivo sai criptografado com gpg AES-256; sem a senha o backup não roda), colados pelo admin. O repositório é **público** desde 30/11/2026: nada de segredo em código, artifact ou log. Detalhes e limites do Free em `docs/tecnico/banco.md`.
- **Vercel:** projeto `wms-smartshield`, time "WMS" (Hobby). O `.vercelignore` publica só a tela.
- **GitHub:** `wmsestoquesmart/wms-smartshield` (público desde 30/11/2026).
- **Bling:** app privado "WMS Smart Shield" (Área do Integrador).
  - Escopos: Produtos (leitura), Controle de Estoque + Inserção, Depósitos. A separação precisa também de **Pedidos de Venda (leitura)**.
  - Link de redirecionamento: `https://xxfingldqplbralrrvtt.supabase.co/functions/v1/wms`.
  - Client ID e Client Secret ficam **só** na tabela `config` (colados pelo admin na tela). Nunca no código.

## Regras de negócio (não quebrar)

1. **Kit virtual** (`formato='E'` e `tipo_estoque='V'`): a baixa vai para os **componentes** × quantidade. O valor do kit é a soma do custo dos componentes.
2. **Valor do produto** = `fornecedor.precoCusto` do Bling. Se estiver vazio, usa o `preco` de venda. O valor só aparece em telas do WMS (ex.: aprovação da contagem); **todo lançamento no Bling (entrada E e saída S) vai com `preco` e `custo` = 0**, para não contar valor.
3. **Operador não lança direto no Bling:** saída rápida de operador vai **sempre** para Aprovações, mesmo com a permissão `direto` (27/11/2026, decisão 0017); entrada rápida de operador sem `direto` também. Elas ficam em `movimentos` com status `PENDENTE` (com `produto_id`) e só vão para o Bling quando um admin aprova em Aprovações (`decidir` com id `M<id>`); recusada vira `RECUSADO`. Admin lança direto. Erro do Bling aparece como um X; tocar explica o motivo.
3a. **Erros para resolver** (25/11/2026): saída/entrada (`SAIDA`/`ENTRADA`, sem `chave`, fora as do Recebimento) com status `ERRO` nos últimos 30 dias aparece em Aprovações (`errosMov`, permissão `aprov`). "Tentar de novo" (`tentarDeNovo`: ERRO → LANCANDO → OK/ERRO, como o `decidirMov`) e "Resolvido por fora" (`resolverErro`: status `RESOLVIDO`, `movimentos.resolvido_por`/`resolvido_em`). Contador no card Aprovações do Início. A **saída** confere o saldo livre do Bling antes de aceitar (`conferirLivre`; kit pelos componentes) e recusa na hora; sem a permissão "saldo", mensagem e erros do histórico vão sem números (`erroSemSaldo`).
3b. **Saída rápida:** o histórico de saídas fica na própria tela (admin vê de todos, com quem fez; o relatório de perdas foi retirado em 17/11/2026). Só para o que sai **sem documento no Bling** (uso interno, perda, demonstração, brinde avulso, outro). Nunca para itens que já estão em NF ou pedido, senão baixa em dobro. O motivo "Outro" exige observação.
4. **Brinde do Checkout:**
   - A extensão manda `GET ?action=brinde&token=...&pedido=&cliente=&texto=`.
   - O texto é separado por `, ; + / e`, com quantidades como "2x", "x2" ou "2un".
   - A aba **Brindes** liga o texto ao SKU.
   - É **idempotente**: a chave é pedido + cliente + texto, protegida por uma trava (`pg_advisory_xact_lock`).
5. **Contagem cíclica:**
   - São N produtos por dia (padrão 8). Vai primeiro quem está há mais tempo sem contar e, no empate, o de maior valor.
   - Só entram produtos com estoque próprio, **nunca kit virtual**, e **nunca produto sem SKU**.
   - A contagem é **cega**: o saldo do Bling só aparece depois de confirmar.
   - **Toda** diferença (pequena ou grande) vai para **Aprovações**: nada é ajustado no Bling sem um admin aprovar (o ajuste automático foi retirado em 17/11/2026).
   - O ajuste lança **a diferença**, nunca o saldo absoluto, para não apagar vendas feitas no meio do caminho.
6. **Produtos ligados ou desligados** (coluna `produtos.visivel`):
   - Só os ligados aparecem na busca e na contagem. Exceção na busca (saída/entrada): o **filme (componente) de uma caixa ligada** aparece mesmo desligado, porque a baixa da caixa cai nele.
   - Produto novo chega **desligado**, e sincronizar não muda a escolha.
   - O brinde ignora essa regra e funciona pelo SKU.
7. **Token do Bling:** o refresh é renovado com trava, porque o Bling troca o refresh token a cada uso. Limite de 3 requisições por segundo (pausa de 340 ms). Erro 429 tenta de novo.
8. **Sincronização em lotes:** a etapa `inicio` lista os produtos e a etapa `lote` busca os detalhes por cerca de 25 s. A tela repete até `fim`. A função tem limite de tempo.
9. **Sessão:** PIN de 4 a 6 dígitos, hash SHA-256 com salt (`config.SALT`). 5 erros bloqueiam por 5 minutos. A sessão dura 6 h sem uso e se renova a cada chamada. Precisa sempre existir pelo menos um admin ativo.
10. **Endereçamento (Fase 2):**
    - O endereço tem rua, lado (`LA` esquerda / `LB` direita), profundidade (prateleira, contando da frente para o fundo) e nível (altura, de 1 a 3). Forma oficial: `R1-LA-P2-3`. O app também entende `r1 la p2 3`, `R1LAP23` e `R1.LA.P2.3`.
    - O WMS guarda **onde** o produto fica e, se informado, **quanto tem naquele endereço** (`produto_enderecos.quantidade`, auxiliar). O saldo oficial continua sendo o do Bling.
    - A separação desconta a quantidade do endereço; chegou a 0, o produto sai do endereço. Saldo zerado no Bling tira o produto de todos os endereços (kit: pelo saldo dos componentes); roda ao atualizar a separação e no botão de Endereços › Ajustes (27/11/2026: o Mapa abre na planta de cima, com "Ver em 3D"; criar endereços e liberar sem estoque ficam em Ajustes, `GRUPOS_CFG.end`).
    - Cada produto tem um endereço **principal** e pode ter outros de **reserva**. O primeiro endereço vira o principal, e quando o principal é tirado o próximo no caminho assume.
    - Só o admin cria e exclui endereços, e só dá para excluir endereço vazio. Qualquer usuário guarda e tira produtos.
    - A contagem do dia segue a ordem do caminho: rua, profundidade, lado, nível. Produto sem endereço fica no fim. Produto em 2+ endereços: a pessoa conta cada endereço (bipa a etiqueta ou toca), o total soma sozinho (`registrarContagem` com `porEndereco`, a soma tem que bater) e a quantidade de cada endereço é atualizada (0 não tira da prateleira).
    - **Precisa de endereço** (26/11/2026, `precisamEndereco` em core.js, mesma lógica de `linhasDoPedido`): produto ligado com SKU e estoque próprio + componente (filme, acessório) de kit ligado sem endereço próprio, mesmo desligado. Nunca caixa de película/kit/cópia de anúncio/sem SKU; filme cuja caixa principal tem endereço fica coberto. Usada pela lista Endereços › Sem endereço (com a prateleira vazia mais perto no caminho, `prateleirasVazias`, e o botão "Já guardei" numa linha por produto, que sai da lista sem recarregar, 27/11/2026), pelo Início e pelos Indicadores.
11. **Etiquetas e metade da prateleira:**
    - Etiqueta de 100 × 21,4 mm, 7 por folha de 100 × 150 mm em pé (impressora térmica), código de barras **Code 128** com o código do endereço. A etiqueta é do lugar: **nunca leva o nome do produto** (27/11/2026). A seta aponta para cima: a etiqueta fica na viga da frente, abaixo dos produtos.
    - Dois produtos no mesmo endereço: coluna `produto_enderecos.metade` ('' inteira, 'E' = posição **A**, 'D' = posição **B**. **A é a 1ª metade do caminho** (mais perto da P1) e B a 2ª: de frente para a prateleira, no LA a A fica à esquerda e no LB à direita (decisão de 17/11/2026)). O código ganha a letra depois do nível: `R3-LA-P2-2A`. Cada posição tem etiqueta própria (por padrão as etiquetas saem A e B em **todas** as localizações). A separação exige a etiqueta exata só quando a prateleira tem 2 produtos; com 1 produto, vale qualquer etiqueta dela (sem letra, A ou B).
12. **Separação:**
    - O WMS puxa do Bling os pedidos de venda nas situações marcadas em Administração › Separação (tabela `separacoes`). **Caixa de película** (kit virtual de um filme só) aparece **sempre como caixa** (1, 2 caixas, com os filmes ao lado); sem endereço próprio, é pega no endereço do filme (`endProduto`) e lá desconta em filmes (caixas × filmes por caixa). Outro kit virtual é separado inteiro se tiver endereço; sem endereço, vira os componentes. Pedido ainda não iniciado é recalculado ao abrir e ao atualizar.
    - **Pedido atrasado:** não conferido na bancada há mais que `ATRASO_HORAS` (padrão 24, Administração › Separação), contando de quando o pedido **entrou na separação** (`separacoes.criado_em`, quando chegou numa situação marcada), não da data da venda (24/11/2026). A tela checa a cada 5 min e abre um aviso (e notificação do aparelho, se permitida em Configurações); o mesmo pedido só avisa de novo depois de 2 h. Não abre no meio de Administração, Configurações, Bancada e conferência. Separado que saiu das situações "a separar" no Bling (`fora_da_lista`) não conta.
    - **Saiu sem passar pelo WMS** (25/11/2026): pedido não separado que sai das situações "a separar" **não é mais apagado**: fica com `separacoes.saiu_sem_wms=true` e `saiu_em`, fora de todas as listas (separação, atrasados, lote, mesma caixa, achar, extensão, avisos). Depois o sync confere a situação no Bling (`conferirSaidos`, 8 por vez, guarda em `saiu_situacao`): **cancelado (12) ou apagado (404) é apagado**; ainda numa situação "a separar" = só ficou mais velho que a janela da busca (`saiu_situacao='JANELA'`, não conta como "saiu por fora"); erro 4xx de um pedido vira `ERRO` e não trava os outros. Voltou para "a separar" sem nada separado: é buscado de novo no Bling (itens/cliente de agora) e conta como pedido novo (`criado_em`, `avisado`). O sync grava `fora_da_lista` só onde muda. Separados e saídos ficam guardados **18 meses** (`GUARDA_SEPARADOS`, na `limpezaDiaria`). "Todos os separados" lista 90 dias; mais antigo pela busca (`separados` com `termo`). Linha confirmada à mão sem endereço fica em `separacoes.sem_endereco`.
    - Cada linha é separada bipando a **etiqueta de um endereço do produto** e confirmando a quantidade (não se bipa o produto; se bipar, ele é conferido). Prateleira dividida: a tela diz qual metade pegar. Produto sem endereço: bipa a etiqueta da prateleira de onde pegou (`guardar: true` em `separarLinha`/`separarLote` → `guardarNaSeparacao` guarda o produto, ou o filme da caixa, ali como principal; prateleira com outro produto exige a etiqueta A/B; com dois, recusa) e a linha segue normal; "Não está em prateleira" confirma à mão (conta em "Confirmados sem endereço").
    - No Checkout, o aviso de pedido não separado tem "Fechar e sair do pedido": fecha o aviso e recarrega o Checkout vazio (não libera a conferência).
    - **Lote (uma viagem só):** em Separação, "Pegar os produtos de vários pedidos numa viagem só" escolhe os pedidos; o mesmo produto vira uma linha com a soma (mostra quanto é de cada pedido) e a rota passa uma vez em cada prateleira. Ao confirmar, a quantidade é dividida na ordem dos pedidos e o endereço é descontado uma vez. Pedido completo já vira SEPARADO. Na bancada, "monte cada pedido": cada um é conferido sozinho e sai com a sua etiqueta.
    - **Transportadora** (`separacoes.transportadora`): vem do Bling (`transporte.contato.nome` + `volumes[].servico`); sem ela, da FORMA DE ENVIO da planilha. Aparece em cada pedido, e no lote há "Só de uma transportadora" para marcar só os pedidos dela. Pedido antigo sem a coluna é completado no próximo "Atualizar do Bling".
    - O pedido só vira SEPARADO com todas as linhas completas. A extensão consulta `GET ?action=separacao&token=&pedido=&pedidoId=` e **trava a conferência no Checkout** até estar separado. WMS fora do ar não trava (só avisa).
13. **Entrada e saldo** (menu "Entrada e saldo", só admin):
    - **Entrada** soma no Bling (`POST /estoques` operação E), com motivo (compra, devolução, produção, outro com observação). Kit virtual entra nos componentes × quantidade.
    - **Acertar saldo**: a pessoa informa o total certo e o WMS lança **só a diferença**. Se o saldo do Bling mudou desde que a tela mostrou (venda no meio), recusa e pede para conferir. Kit virtual não tem acerto (acerta os componentes).
    - Fica em `movimentos` com tipo `ENTRADA` ou `ACERTO`, fora do histórico de saídas. Não mexe na quantidade do endereço (essa fica em Endereços › Prateleiras).
14. **Expedição pelo celular (substitui o Checkout do Bling):**
    - Separação: a tela mostra em destaque quantos pedidos há para separar e se atualiza sozinha (a busca no Bling é automática; não há mais "Atualizar do Bling" nem "Bipar o pedido"). Filtro por transportadora no topo (várias ao mesmo tempo, `grupoTransp`: Correios, Azul, Shopee, Mercado Livre, Braspress…; guardado no aparelho) e o lote já parte dos pedidos filtrados. Os separados nas últimas 24 h ficam num bloco verde à parte, 3 por vez com "Ver mais", cada um marcado "conferido" ou "falta conferir". Quem está separando aparece como "nome · 2 de 3" com barrinha; o nome do cliente aparece sem o CPF/CNPJ grudado. A transportadora aparece curta (`transpCurta`: "Azul · e-commerce", "Correios · PAC", "Shopee Xpress"); o nome do cliente que o Bling manda no lugar da transportadora (Shopee) é descartado.
    - Tocar no pedido abre ele com a **rota no mapa**: sai da bancada (entrada da Rua 3, bancada 1 à esquerda e 2 à direita), entra em cada rua até a prateleira mais funda e volta; escolhe o lado com menor caminho.
    - Tudo separado → "Cheguei na bancada: conferir": bipa cada produto (a caixa de película aceita o código do filme), confirma o brinde da planilha e conclui.
    - Concluir: muda a situação no Bling (Administração › Separação, `SIT_CONFERIDO`), pede a etiqueta (`GET /logisticas/etiquetas?formato=PDF&idsVendas[]=`) e põe na fila `impressoes` da bancada, baixa o brinde e marca PEDIDO PRONTO na planilha (`PLANILHA_URL`/`PLANILHA_TOKEN`; **Shopee e Mercado Livre não ficam na planilha**: `semPlanilha` pula o passo, e pendência de planilha antiga deles não aparece, 26/11/2026). O que falhar vira aviso; o pedido fica conferido.
    - **Etiqueta de envio só para quem tem** (23/11/2026): Correios, Melhor Envio (Azul, Latam), Loggi, Shopee e Mercado Livre (`ETIQUETA_TRANSP` em `finalizarPedido`). As outras (Braspress, Rodonaves…) não pedem etiqueta nem geram aviso: sai só a DANFE e a tela mostra "<transportadora> não usa etiqueta de envio". Pedido sem transportadora tenta a etiqueta como antes. **Shopee e Mercado Livre** (`SO_ETIQUETA`): só a etiqueta de envio, sem a DANFE simplificada. O PDF do Bling do ML traz etiqueta + DANFE + declaração de conteúdo: `arquivoEtiqueta` devolve `soEtiqueta` e a Bancada (`paginasDaEtiqueta`) pula as páginas com DANFE/"Documento auxiliar" ou "Declaração de conteúdo" no texto (sobrou nada: página 1), 28/11/2026. O marketplace é reconhecido pelo número do pedido na loja (`transpMarket`): Mercado Livre = `2000` + 12 dígitos (o Bling manda só o serviço, ex. "Normal (100009)", às vezes com o nome de quem recebe), Shopee = 6 dígitos + 8 letras/números; aparece só "Mercado Livre" / "Shopee". A etiqueta da Shopee vem do Bling como `.zip` com ZPL (imagem `~DG …:Z64:` chamada por `^XG`); a Bancada abre o zip, converte em PNG (`etiquetaZplImgs`) e imprime como as outras (ZPL só de texto não é lido: imprimir pelo Bling).
    - **DANFE simplificada (etiqueta 10 × 15 cm):** depois da etiqueta de envio, sai a DANFE Simplificado - Etiqueta. O Bling não gera ela pela API: o WMS acha a nota do pedido (`GET /pedidos/vendas/{id}` › `notaFiscal.id`, `GET /nfe/{id}`), baixa o XML (`GET /nfe/documento/{chave}?formato=xml`, gzip + base64) e monta a etiqueta (chave em Code 128 C, protocolo, emitente, destinatário, valor). Liga/desliga em Administração › Separação (`IMPRIMIR_DANFE`). Precisa do escopo **Notas Fiscais** no app do Bling. Fica em `impressoes` com `tipo='DANFE'` e os dados em `dados`.
    - **Melhor Envio:** pedido enviado pelo Melhor Envio tem a etiqueta de transporte lá. Conectado em Administração › Bling › Melhor Envio, de preferência por **token pessoal** (ME › Integrações › Permissões de acesso › Gerar novo token; `ME_REFRESH=PESSOAL`, não renova; o assistente do app exige unidade de postagem perto do endereço e Cianorte não tem) ou por app (app próprio no ME, Integrações › Área Dev., permissões `orders-read shipping-generate shipping-print`; Client ID/Secret e e-mail de contato em `config` `ME_*`; callback = URL da função, `state` começa com `me`; token 30 dias, renova sozinho). Ao concluir, o WMS busca `GET /api/v2/me/orders/search?q=<CPF/CNPJ do destinatário da nota>` e pega o envio com `invoice.key` = chave da NF-e (status released/posted). Comprado e não gerado: gera (`POST /shipment/generate`). Na fila fica `link='melhorenvio:<id>'`; ao imprimir pede o PDF em `GET /api/v2/me/imprimir/pdf/<id>`. Achou no ME, não pede ao Bling.
    - **Mesma caixa** (21/11/2026): pedidos do mesmo cliente ainda não conferidos (ex.: máquina num pedido e acessórios em outro, cada um com sua nota) aparecem na conferência (`juntos`). "Sim, mesma caixa" confere todos juntos (os dois precisam estar separados). Ao concluir, **só o pedido que tem o frete** (o da máquina) imprime: a etiqueta de envio e a DANFE dele (faixa "Pedido #X"). O pedido dos acessórios só vai junto na caixa, sem etiqueta nem DANFE. O WMS acha o do frete tentando a etiqueta de cada pedido; erro de etiqueta do pedido sem frete não vira aviso. Os dois mudam de situação no Bling.
    - O PC da bancada fica na tela **Bancada** (`#bancada`), que imprime a fila a cada 3 s. Para imprimir sem janela, o Chrome abre com `--kiosk-printing` (impressora padrão = térmica).
    - **Nada some depois do Concluir** (26/11/2026):
      - Batimento: cada `filaImpressao` grava `config.BANC_VISTO_<n>` (now()). `estadoBancadas` devolve, por bancada, sem sinal há quanto tempo, pendentes, espera da mais antiga (`coalesce(impressoes.na_fila_em, criado_em)`; `na_fila_em` muda ao reimprimir/mover) e `problema` (pendente há > 2 min, ou com fila e sem sinal > 2 min, ou parada após 3 falhas). As paradas vêm em `paradasLista`: no aviso, "Tentar de novo" (`marcarImpressa` reimprimir) ou "Tirar da fila" (`tirarDaFila`: status `DESCARTADA` + pendência etiqueta/danfe no pedido), 26/11/2026.
      - Tela de concluído: `impressaoDoPedido` a cada 4 s por até 40 s ("Impresso às…", "Bancada 1 sem sinal há…"; com problema o "Mandar p/ bancada" vira o botão em destaque).
      - Separação: aviso vermelho no topo com `problema` ("Mandar para a bancada 2" = `moverFila`; no PC, "Abrir a Bancada aqui").
      - Pendências: `separacoes.pendencias` jsonb `[{id, tipo: situacao|etiqueta|danfe|brinde|planilha, msg, em, bancada, ...}]`, gravado pelo `finalizarPedido` (passos extraídos: `situacaoConferido`, `etiquetaNaFila`, `danfeNaFila`, `brindeDoConcluir`, `planilhaPronto`). Bloco "N conferidos com pendência" na Separação: `refazerPendencia` refaz só o passo (reserva `fazendo` 2 min; etiqueta/DANFE já na fila não entram de novo) e `resolverPendencia` ("Resolvido por fora"); resolvida ganha `resolvido`/`resolvidoPor`/`como` e sai do bloco. Regra de transportadora (Braspress só DANFE, Shopee/ML só etiqueta) não vira pendência.
    - Precisa no app do Bling: escopo **Integrações Logísticas** (etiqueta), **Gerenciar situações dos Pedidos de Venda** e **Notas Fiscais** (DANFE).
15. **Busca automática e aviso de pedido novo:** o Supabase (pg_cron + pg_net, job `wms-pedidos`, a cada 2 min) chama `GET ?action=cron&token=` (`config.CRON_TOKEN`), que roda a mesma sincronização do "Atualizar do Bling" (pula se alguém atualizou há menos de 1 min). Pedido novo na lista (`separacoes.avisado=false`) vira notificação pelo **Firebase Cloud Messaging** (projeto `wms-smart-shield` na conta wmsestoquesmart@gmail.com) em todos os celulares com o app (tabela `dispositivos`, registrados ao entrar no app). A conta de serviço fica só em `config.FCM_CONTA` (colada em Administração › Separação, que tem o botão de teste). `app/google-services.json` é a configuração pública do app (pode ficar no repositório); a chave `*firebase-adminsdk*.json` nunca.
16. **Recebimento** (menu Recebimento, tabelas `recebimentos` e `fornecedor_itens`):
    - Escolhe o **XML da NF-e** do fornecedor. Cada item é ligado a um produto: pelo que o WMS já aprendeu daquele CNPJ + código do fornecedor, pelo código de barras (`cEAN`) ou pelo SKU. Sem ligação, a pessoa escolhe o produto e as unidades por unidade da nota (fator); o WMS lembra. Item que não é estoque (frete) é marcado para ignorar.
    - Conferência: cada bipe soma 1 (ou − e + no item). Falta e sobra aparecem por item.
    - Guardar: sugere o endereço principal do produto; sem endereço, a prateleira vazia mais perto no caminho. Soma na quantidade do endereço (caixa de película sem endereço próprio vai para o endereço do filme, em filmes).
    - **Dar entrada no Bling** (só admin): entra a quantidade **contada**, não a da nota, motivo "Compra / chegada de fornecedor", com NF, fornecedor e a diferença na observação; valor zerado (regra 2). Fica em `movimentos` como ENTRADA. Recebimento com item já lançado não pode ser apagado.
17. **Histórico por endereço** (`endereco_historico`): guardar, tirar, quantidade, posição, principal, separação (com o pedido), saldo zerado e criar/excluir endereço. **Indicadores** (admin): **Uso do WMS** (`usoDoWms`: dos pedidos que entraram na separação em cada dia, separados pelo WMS × saíram por fora × ainda na lista, por dia e por transportadora, e os últimos que saíram por fora; o Início do admin mostra "Ontem: N de M pedidos passaram pelo WMS"), itens confirmados sem endereço, separação por dia e por pessoa, tempo médio, acurácia das contagens, curva ABC com endereço, saídas por motivo e ocupação.
17b. **Comprar** (agente de compra, 21/11/2026; antes "Vai acabar"; menu do admin; tabelas `vendas` e `ritmo`): fornecedor na China, então a previsão olha 7–8 meses à frente.
    - **Carga:** o cron (`ritmoPasso`: por rodada no máximo 4 páginas da lista OU 40 pedidos lidos OU só o recálculo; o plano Free corta a função com ~2 s de CPU) lista os pedidos de venda do Bling (12 meses na 1ª vez, `RITMO_JANELA=365`; depois 15 dias a cada 6 h para pegar cancelamentos) e lê os itens do mais novo para o mais antigo. `ritmoCalcular` a cada 30 min.
    - **Ritmo/dia** = maior entre a média de 90 dias, a de 12 meses e a do mesmo período do ano passado até a compra chegar (sazonalidade, só com 12 meses completos). Cancelado (situação 12) não conta; kit virtual vira componentes (filmes).
    - **Prazos** (config, na própria tela): `COMPRA_PRAZO` 180, `COMPRA_FOLGA` 45, `COMPRA_INTERVALO` 90 dias.
    - **A caminho:** pedidos de compra do Bling em aberto/andamento (`GET /pedidos/compras`, `valorSituacao` 0 e 3, itens pelo detalhe). Precisa do escopo **Pedidos de Compra** no app do Bling; sem ele, a caminho = 0 e a tela avisa.
    - **Quais produtos:** só os ligados no WMS (e o filme de uma caixa ligada), ativos no Bling e com SKU.
    - **Cor:** dias = (saldo + a caminho) / ritmo. Vermelho "comprar agora" se < prazo + folga; amarelo "em breve" se < prazo + folga + 30; verde o resto. "Pedir até" = hoje + (dias − prazo − folga).
    - **Sugestão** = ritmo × (prazo + folga + intervalo) − saldo − a caminho (mínimo 0). "Copiar lista" gera SKU + quantidade dos produtos **marcados** (caixinhas do WMS em cada card, guardadas no aparelho em `wms_cmp_sel`, filtro "Só os marcados"); sem marcados, dos vermelhos e amarelos.
    - **Filme em caixas** (unidade usada na empresa): filme mostra saldo, saída/dia, a caminho e sugestão em caixas (43 filmes = 0,86 cx de 50), pela maior caixa de película dele (kit virtual de 1 componente). A sugestão é arredondada para caixas inteiras e a lista copiada sai com o SKU da caixa.
    - **No computador** (≥1100 px com menu fixo): números no alto (filtram) e lista com a barra de cobertura (estoque cheio, a caminho listrado, traço = prazo + folga, faixa amarela = em breve), pedir até e comprar. Celular: os cards.
    - Início do admin: "N produtos para comprar agora". Prateleiras (produto): "Acaba em ~N meses". Desenho em `docs/superpowers/specs/2026-11-21-ritmo-design.md`.
17c. **Produtos** (21/11/2026, menu para todos): lista dos produtos ativos com a quantidade do Bling lida na hora (`listarProdutos`: saldo físico total; kit virtual = o que dá para montar pelos componentes; filme também em caixas), endereço principal, busca e filtros (todos do Bling ou só os ativos no WMS; Todos / Com estoque / Zerados). Tocar abre o detalhe com **Corrigir quantidade** (`corrigirQuantidade`): vira uma contagem (`registrarContagem`, obs "Correção pela aba Produtos") e vai para **Aprovações**; o Bling só muda quando o admin aprova (lança a diferença). Kit não tem correção: o detalhe tem um botão para abrir o componente. "Dar saída" no detalhe abre a Saída rápida com o produto já escolhido (kit cai no filme). Não mexe nas quantidades das prateleiras. Desenho em `docs/superpowers/specs/2026-11-21-produtos-design.md`.
17d. **Produto principal** (23/11/2026, decisão 0013): cópias de anúncio da Shopee no Bling (sem padrão de nome) e kits de acessórios aparecem pelo produto de verdade (`canonMapa`/`vendidosCanon` em core.js). Filme = SKU `FPR…` (ou componente sem SKU); caixa de película = kit de 1 filme; entre caixas do mesmo filme e quantidade a principal é a ligada no WMS, senão a mais antiga. Outro kit virtual vira os componentes (KIT-2-ESPG-V1 = 2× ESP-G). Vale na Separação, Conferência, caixa/medidas, Comprar e aba Produtos.
17e. **Filme sempre em caixa** (23/11/2026, decisão 0014): filme = SKU `FPR…` não kit; caixa principal = `canonMapa().caixaDoFilme` (tamanho do kit no Bling). Em toda tela o filme aparece com o nome da caixa e em `1,2 cx (30 filmes)` (`cxTxt`/`qtdCx`/`campoQtd` na tela; `packDe`/`comCaixa` no servidor); no Bling tudo continua em filmes. Busca: caixa e filme são um item só (Endereços continua a caixa). Contagem: filme de caixa ligada entra mesmo desligado e conta só em caixas. Separação: filme avulso vira a caixa (qtd com vírgula). Saída/Entrada/Acerto: Caixas ou Filmes (`wms_un_filme`).
17f. **Ajustes distribuídos** (24/11/2026): Administração só com Integrações e Usuários. As outras configurações abrem pela engrenagem "Ajustes" no título da tela (só admin; `GRUPOS_CFG`, tela `ajustes`): Separação (Pedidos e bancada, Brindes), Endereços (Criar e liberar), Contagem do dia (produtos por dia), Produtos (sincronizar, ligar/desligar, Medidas) e Comprar (Prazos da compra e Recalcular). Onde este arquivo diz "Administração › Separação/Produtos/Medidas/Brindes/Regras", leia "Ajustes" da tela correspondente.
17g. **Permissões por usuário** (24/11/2026; `usuarios.permissoes` jsonb, null = padrão): admin pode tudo. Para o operador, o admin liga/desliga em Administração › Usuários telas (`separar, receb, saida, estoque, contagem, end, produtos, ritmo, indic, aprov`) e ações (`direto` lança a entrada no Bling sem aprovação/acerta saldo/dá entrada do recebimento; a saída do operador nunca vai direto, `saldo` vê o saldo do Bling, `enderecos` exclui endereços, imprime etiquetas e libera sem estoque; `criarEnd` cria endereços (28/11/2026, separada); com uma delas o operador abre Endereços › Ajustes só com a parte dele, `ajustesEnd()`). Padrão: as 7 primeiras telas, sem ações. O servidor confere (`pode`/`exige`, `PERM_DE_ACAO` libera funções de admin pela permissão); a tela esconde menu, barra e botões (`pode()`).
17g2. **Transportadoras por usuário** (26/11/2026; `usuarios.transportadoras` jsonb, null = todas): Administração › Usuários › "Transportadoras na separação" (famílias de `grupoTransp`, lista em `gruposTransp`: padrão + as dos pedidos de 180 dias). O servidor filtra `separacao` (devolve `soTransp`), `separados`, `atrasados` e a notificação de pedido novo (cada celular pelo `dispositivos.usuario`; `notificarTodos` aceita função). `transpCurta` do servidor agora é igual à da tela. Não filtra abrir pedido pelo número/etiqueta.
17h. **Proteções contra lançamento em dobro** (24/11/2026, decisão 0015):
    - **Envio único:** `UMA_VEZ` + `_envio` + tabela `envios`. A tela reusa o código quando a mesma ação repete depois de erro de rede.
    - **Aprovação:** PENDENTE vira LANCANDO antes do Bling.
    - **Contagem:** nova substitui a pendente (SUBSTITUIDO); aprovar recusa se houve ACERTO/AJUSTE/contagem aprovada depois.
    - **Recebimento:** item a item (LANCANDO/lancado), em partes de 60 s.
    - **Kit:** `lancar` desfaz os componentes já lançados se um falhar.
    - **`finalizarPedido`:** pedido já conferido não imprime de novo.
    - **Erros para resolver** (26/11/2026): "Tentar de novo" recusa se já houve lançamento OK do mesmo tipo e produto depois do erro, ou se o erro é incerto (`ERRO_INCERTO`: 5xx, rede, kit que não desfez; a tela só oferece "Resolvido por fora").
    - **Pendências do Concluir:** situação só muda se o pedido ainda está "a separar"; planilha não tenta depois de 6 h (acha só pelo nome); brinde guarda o texto inteiro (é a chave da baixa) e só admin/`aprov` marca "Resolvido por fora".
    - **Guardar na separação:** confere o produto bipado antes; se a linha falhar, desfaz o vínculo; a tela sempre pede confirmação da prateleira. `moverFila` não leva a impressão reservada há menos de 3 min.
    - **Brinde:**
      - só conclui sabendo do brinde;
      - texto exato ou o mais longo, com 4 letras ou mais;
      - limite de 20;
      - chave por item.
    - **Bancada:**
      - `reservarImpressao` por aparelho (`wms_dev`);
      - a cada 8 s parada no expediente, 1 min fora dele (antes das 8h, depois das 19h, sábado depois das 13h, domingo) e 3 s imprimindo;
      - só no computador.
    - **Permissões:** o servidor confere a tela de cada ação (`TELA_DE_ACAO`). `listarProdutos` sem saldo para quem não tem "saldo".
    - **PIN:** bloqueio que cresce (`tentativas.total`).
    - **Saldo zerado:** pula produto guardado há menos de 24 h.
    - **Tela:**
      - `call` com tempo limite (`LENTAS`);
      - resposta de outra tela é ignorada (`DA_TELA` + `S.ver`);
      - câmera contínua na conferência e no recebimento;
      - `iniciar` com "Tentar de novo".
    - **Cron:** o Comprar só roda quando a separação pulou; `limpezaDiaria`.
18. O retorno do OAuth do Bling **não pode servir HTML**, porque o Supabase entrega como texto puro. Ele faz um 302 de volta para a tela com `?bling=ok|erro&msg=`.

## Como testar (sempre antes de publicar)

```bash
# Postgres local na porta 5433 (usuário postgres, sem senha)
cd test && npm i
node server.test.mjs            # 48 testes: servidor + banco + Bling simulado
node devserver.mjs &            # tela + API local em http://localhost:8787
python3 ui.py                   # fluxo da tela no Chrome (Playwright); capturas em test/shots/
```

## Como publicar

1. **Banco:** cole o SQL novo no SQL Editor do Supabase. Use `alter table ... add column if not exists`. Nunca apague dados sem perguntar.
2. **Servidor:** rode `scripts/build.sh` e publique `supabase/functions/wms/index.ts` como a função `wms`. Pode ser com `supabase functions deploy wms --no-verify-jwt`, se o CLI estiver logado, ou colando no editor do painel e clicando em "Deploy updates". Confira depois com `POST {"acao":"estado"}`.
3. **Tela:** rode `scripts/build.sh` e faça commit do `index.html` na `main`. A Vercel publica sozinha.

## Extensão do Chrome (`extensao/`)

- MV3. Roda no Checkout e na Nota Fiscal do Bling. `build.sh` gera `dist/` com esbuild.
- O que ela faz:
  - escolhe a menor caixa de envio e mostra a montagem em 3D, passo a passo (`packer.js`, `viewer.js`);
  - mostra a transportadora e o peso;
  - trava o leitor até alguém confirmar "Brinde colocado", e então chama o WMS;
  - trava a conferência de pedido que ainda não foi separado no WMS (desliga em ⚙ › WMS › Separação);
  - marca `PEDIDO PRONTO` na planilha quando a conferência chega a 100%.
- Configuração em ⚙ (`chrome.storage`): `sheetUrl`/`sheetToken` da planilha e `wmsUrl`/`wmsToken` do WMS. A URL e o token do WMS ficam em Administração › Extensão.
- Versões: o PC da expedição estava na **2.4.1** (16/11/2026). Existe uma cópia **3.0.1** em `Downloads\extensão smart` (14/11) que é um ramo à parte, só compilado: tem a tela do Pedido de Venda e backup das configurações, mas **não** tem brinde, planilha nem WMS. A linha oficial é a deste repositório (2.6.0+).
- Para atualizar sem perder as configurações (caixas, medidas, planilha): substituir os arquivos **na mesma pasta** que o Chrome já carrega e clicar em recarregar em `chrome://extensions`. Carregar de outra pasta cria outra extensão, com as configurações vazias.
- Caixas (C×L×A em mm): 11 = 205×150×70 · 22 = 260×190×90 · 33 = 355×150×190 · 44 = 335×210×60 · 55 = 372×262×255.

## Pendências (em 16/11/2026)

- [ ] Ligar os 13 componentes dos kits que estão desligados e por isso nunca entram na contagem: ESP-COR-15, ESP-COR-30, ESP-G, ESP-P, ESTILETE-01, FLAN-MICRO, LAMINAREC, LENÇO-MICRO, LIMPATELA250, LIMPATELA500, TAPAPOIO, TAPAPOIO-G, UVMAQUINA. **Decisão do Danilo/Eduardo.**
- [ ] Revisar os produtos ligados que talvez não sejam estoque físico: CFOP5101, EMBATRP, CARREIMPRE, CARREGRA, CARREVIR (estes três estão sem valor no Bling).
- [ ] Cadastrar SKU no Bling para os filmes MacBook (coreana, privacidade, transparente) e para o display touchscreen da máquina.
- [ ] Extensão: instalar a **v2.6.1** no PC da expedição e colar a URL e o token do WMS novo (a v2.5.1 recusava a URL da Supabase).
- [ ] **Comprar:** ligar o escopo "Pedidos de Compra" (leitura) no app do Bling e reconectar em Administração › Bling, para o "a caminho" funcionar.
- [ ] **Separação:** ligar o escopo "Pedidos de Venda" no app do Bling, reconectar, e marcar as situações em Administração › Separação.
- [ ] Recadastrar os funcionários (só "Eduardo" existe) e mapear os brindes (aba Brindes vazia).
- [ ] Arquivar o WMS antigo (Apps Script na conta contato@smartshield.com.br e outro na conta taredondo.ai) depois de confirmar que o novo está em uso.
- [ ] Estufa UV: duas contagens deram falta (−7 e −6), as duas marcadas como "recontar".
- [ ] Peso da UVMAQUINA na extensão (sem peso).
- [x] **Fase 2, endereçamento:** feito na branch `fase2-enderecamento` (tabelas `enderecos` e `produto_enderecos`, tela 📍 Endereços).
- [ ] Endereçamento: criar as ruas no Mapa, guardar os produtos, marcar as metades e imprimir as etiquetas (Endereços › Etiquetas).
- [x] **Fase 2:** separação em lote (18/11/2026).
- [x] **APK** (18/11/2026): `app/` (Capacitor 7, abre a tela da Vercel) + `.github/workflows/apk.yml`. Baixar em https://wms-smartshield.vercel.app/WMS-Smart-Shield.apk (sem login; o workflow põe o APK na raiz do site a cada versão) ou em WMS › Configurações › Baixar o app. O Releases do GitHub só abre logado, porque o repositório é privado. Instalado e funcionando no celular (18/11/2026). Nome do app: WMS. Ícone das notificações: silhueta branca do escudo (`ic_stat_wms`, gerada por `app/icones.mjs`, ligada no manifesto por `app/manifesto.mjs` e mandada no envio do Firebase com a cor #FF4E00). Atualização dentro do app: ao abrir, compara a versão instalada (versionCode = número da execução do workflow) com `versao-app.json` do site e oferece baixar e instalar (plugins Filesystem e FileOpener; precisa da permissão de instalar apps do próprio WMS na 1ª vez).
- [ ] **Quiosque** (26/11/2026, decisão 0016): `app/quiosque.mjs` (rodado pelo `apk.yml`) escreve AdminReceiver/Quiosque/QuiosquePlugin/MainActivity; o app vira dono do aparelho (`adb shell dpm set-device-owner br.com.smartshield.wms/.AdminReceiver`, sem contas no celular) e trava nele. Cartão "Celular fixo no WMS" em Configurações (só admin): liberar 10 min / desativar; a atualização do app pausa 5 min sozinha. Passo a passo em `docs/manual/08-administracao.md`. O `MainActivity` também esconde a barra de cima do Android (puxar mostra por uns segundos). Topo da tela: no app Android (qualquer versão) a tela zera o safe-area (`html.app-android`, `--sa-top`/`--sa-bottom`), a pedido do Eduardo; com app antigo (antes do 1.9) num Android 15+, a barra fica por cima do cabeçalho até atualizar. Testado no Xiaomi (Android 10). O app fica só na vertical (`screenOrientation=portrait` na MainActivity, posto pelo quiosque.mjs; a partir do APK 1.10). Tela nova: `vigiarVersaoTela` (a cada 3 min, HEAD da página, compara a ETag da Vercel) recarrega sozinho no Início/Separação/login sem janela aberta e na Bancada quando não está imprimindo; Configurações › "Atualizar a tela agora".
- [x] Recebimento pela nota do fornecedor e aviso de pedido atrasado (18/11/2026).

## Segurança (regras do projeto)

- Nunca digite senhas, PINs, Client Secret ou tokens por conta própria. O usuário cola. Autorizações OAuth (Google, Bling, GitHub, Vercel) são sempre do usuário.
- Nunca grave segredos no repositório.
- Não aprove ajustes de contagem nem dê baixa no Bling sem pedido explícito: isso mexe no estoque oficial.
- Antes de mudar algo no Bling (cadastro, app), descreva a mudança e confirme.
