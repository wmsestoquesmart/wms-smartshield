# WMS Smart Shield: revisão, comparação com concorrentes e prioridades

*Para Danilo e Eduardo, 25/11/2026. As linhas "Onde" no fim de cada item servem para quem for programar e podem ser puladas na leitura.*

---

## 1. Resumo

1. **O WMS é forte onde o trabalho é específico da Smart Shield.** Ele trata filme em caixa (a caixa é pega e descontada no endereço do filme), gera etiqueta por canal (Melhor Envio, Shopee, Mercado Livre e a DANFE simplificada que o Bling não gera), resolve a "Mesma caixa" para pedidos do mesmo cliente, tem proteção contra lançamento em dobro e um Comprar pensado para o prazo de 6 meses da China. Tudo isso sem pagar licença.
2. **O atraso está no uso, não nos recursos.** Por semana, uns 35 pedidos passam pelo WMS de uns 500 vendidos (entre 5% e 7%). Nenhum brinde está mapeado. Houve 4 contagens em 30 dias e as 4 foram recusadas. Só 12 dos 140 endereços estão ocupados, 26 dos 44 produtos ligados não têm endereço e o Recebimento nunca foi usado.
3. **Comparado aos concorrentes, faltam quatro coisas.** Montar a fila de separação pelo prazo do marketplace e pela hora da coleta, com lotes sugeridos sozinhos (UpSeller, Veeqo). Receber a mercadoria a partir do pedido de compra (UpSeller, Base.com). Tratar devoluções (Base.com, Magis5). Contar o estoque prateleira por prateleira (Base.com).
4. **O primeiro passo é medir quantos pedidos passam pelo WMS e deixar a trava do Checkout nas mãos do admin.** Depois vêm: a contagem e o endereçamento acontecendo no caminho do trabalho, sem tarefa extra; os brindes baixando de verdade; e o fim dos erros de saída por saldo reservado.
5. **Parte do trabalho é de gestão, não de programação.** Falta o Danilo definir a regra "todo pedido passa pelo WMS", fazer um mutirão de uma manhã para endereçar o armazém e dar à contagem do dia um responsável e um horário fixo.

---

## 2. Comparação com concorrentes

### 2.1 Quem são e quanto custam

| Concorrente | Tipo | Preço aproximado | Integra com o Bling? |
|---|---|---|---|
| **Bling** (Checkout, Check-in, Conferência de estoque) | ERP que vocês já usam | Titânio a partir de R$120/mês na faixa de 500 pedidos. Com 2.500 a 3.000 pedidos por mês, a Smart Shield cai numa faixa maior do Titânio, cujo preço não foi captado (a página mostra valores inconsistentes). A impressão automática de etiquetas exige o Titânio ou acima. | É o próprio Bling |
| **Olist ERP** (antigo Tiny) | ERP para e-commerce, com Separação e Embalagem | O módulo de Separação só existe a partir do Impulsione: R$390/mês no preço cheio (R$234 na promoção dos 3 primeiros meses) | Não. Seria trocar o Bling |
| **UpSeller** | ERP para marketplaces, com WMS leve e app | Plano grátis existe. O Checkout de Pedido começa no Inicial, R$149/mês (blog oficial, 10/11/2026) | Não confirmado. É um ERP próprio |
| **Base.com** (antigo BaseLinker) | Central de marketplaces com WMS e app | Sob consulta | Sim, com artigos de ajuda para o Bling |
| **ANYMARKET** | Central de marketplaces com módulo de Expedição | Sob consulta. Os recursos variam por plano | Não confirmado |
| **Ideris** | Central de marketplaces | Aprox. R$269 a R$1.124/mês (blog do Bling, fev/2026, pode ter mudado) | Sim, nativo |
| **Magis5** | Central de marketplaces | Não confirmado (o site não mostra preço) | Sim, segundo o site |
| **Eccosys** | ERP + WMS para e-commerce | Sob cotação | Não. É concorrente do Bling |
| **Estoca** | Armazém terceirizado (fulfillment) | Sob cotação | Sim |
| **ShipHero** | WMS completo (EUA) | Aprox. US$15.000/ano + aprox. US$5.000 de implantação (valores de referência do site) | Não encontrado |
| **Veeqo** (Amazon) | Estoque e expedição com separação pelo celular | Conflito no próprio site: "grátis" numa página e US$19 a US$150/mês em outra | Não encontrado |
| **Linnworks** | Pedidos e estoque com WMS (Reino Unido) | Sob cotação. Estimativas de terceiros: aprox. US$150 a 200/mês | Não encontrado |

Para dar uma ideia do valor do que já foi construído: a Ordoro cobra US$499/mês pelo pacote compras + inventário + previsão (o equivalente ao Comprar + Contagem). A ShipStation só libera "receber bipando" e "previsão de reposição" no plano Premium (US$349,99/mês).

### 2.2 Recursos lado a lado

Legenda: **✓** tem · **parcial** tem uma parte · **✗** não tem · **—** não encontrado nas páginas consultadas (pode existir).

| Recurso | **Smart Shield WMS** | Bling | Olist | UpSeller | Base.com | Veeqo |
|---|---|---|---|---|---|---|
| Endereço por prateleira (rua, lado, nível) com etiquetas | ✓ (com metades A/B, mapa 3D e histórico) | parcial (campo de texto livre) | parcial (campo de localização) | parcial (estante) | ✓ | ✓ |
| Rota de separação pelo caminho | ✓ | ✗ | parcial (lista impressa por localização) | — | ✓ | ✓ |
| Vários pedidos numa viagem só (lote) | ✓ | parcial (checkout por produto único) | ✓ | ✓ | ✓ | ✓ |
| Lote sugerido sozinho pelo tipo de pedido (ondas) | ✗ (escolha manual) | parcial | parcial (filtros por quantidade) | ✓ | parcial | ✓ |
| Fila pelo prazo do marketplace e pela hora da coleta | ✗ | — | parcial (filtro por forma de envio) | ✓ | — | — |
| Conferência bipando na bancada | ✓ | ✓ | ✓ | ✓ (com voz) | ✓ | ✓ |
| Etiqueta + DANFE impressas ao concluir | ✓ (Melhor Envio, Shopee, DANFE simplificada) | ✓ (Titânio ou acima) | parcial | ✓ | — | — |
| Contagem cíclica cega com aprovação do ajuste | ✓ (mas quase parada no uso) | parcial (conferência pelo app, não cega) | — | — | parcial (inventário com documento) | parcial |
| Contar prateleira por prateleira | ✗ | parcial | — | — | ✓ | parcial |
| Recebimento conferido | parcial (só pelo XML do fornecedor, nunca usado) | parcial (pelo XML) | parcial | ✓ (pelo pedido de compra) | ✓ (pelo pedido ao fornecedor) | — |
| Sugestão de compra com prazo longo e o que está a caminho | ✓ (sazonal, em caixas, barra de cobertura) | parcial | parcial | ✓ | parcial | — |
| Gerar o pedido de compra a partir da sugestão | ✗ (copia a lista ou baixa Excel) | — | — | ✓ | ✓ | — |
| Saldo disponível (físico − reservado) antes da saída | parcial (só para admin) | — | ✓ | ✓ | — | — |
| Devoluções | ✗ (só um motivo da Entrada) | — | — | — | ✓ | — |
| Feito para filme em caixa (caixa pega e descontada no filme) | ✓ | — | — | — | — | — |
| Caixa de envio sugerida com montagem 3D | ✓ | — | — | — | — | — |
| "Mesma caixa" (dois pedidos do cliente, uma etiqueta) | ✓ | — | — | — | — | — |
| Produtividade por pessoa e histórico da conferência | parcial (só separação, 30 dias) | — | — | parcial (7 dias por usuário) | — | ✓ |
| App Android próprio | ✓ | ✓ | — | ✓ | ✓ | ✓ |
| Custo de licença | R$0 (planos gratuitos) | já pago | R$390/mês cheio | a partir de R$149 | sob consulta | conflito no site |

### 2.3 Onde o WMS está à frente

- **Foi feito para o produto da Smart Shield.** A caixa de película é pega e descontada no endereço do filme. O filme aparece em caixas ("1,2 cx (30 filmes)"). As cópias de anúncio da Shopee viram o produto de verdade (decisões 0013 e 0014). Nenhum concorrente mostra algo parecido.
- **A expedição multicanal está mais completa que a do Checkout do Bling.** O WMS acha a etiqueta no Melhor Envio pela chave da nota, transforma o arquivo de etiqueta da Shopee em imagem, monta a DANFE simplificada a partir do XML e segue a regra de cada transportadora ("não usa etiqueta" para Braspress, só etiqueta para Shopee e ML). Também tem a "Mesma caixa".
- **O endereçamento é de verdade.** Tem mapa, rota, metades A/B, etiquetas térmicas prontas e histórico por endereço. No Bling, a localização é um campo de texto.
- **O estoque oficial está protegido.** A contagem é cega, o ajuste lança só a diferença, há trava contra baixa e etiqueta em dobro, e o kit desfaz os componentes se um deles falhar.
- **O Comprar é melhor que a reposição comum.** Usa a maior entre a média de 90 dias, a de 12 meses e a sazonal, desconta o que está a caminho e trabalha em caixas inteiras.
- **Não tem custo de licença,** e melhorias na tela chegam ao celular sem reinstalar o app.

### 2.4 Onde está atrás

- **O WMS não sabe se está sendo usado.** Não existe o número "% de pedidos pelo WMS".
- **Fila e lotes:** nada se monta sozinho pelo prazo do marketplace ou pela coleta (UpSeller, Veeqo).
- **Compra e recebimento não se conversam:** a sugestão não vira pedido de compra e o pedido de compra não vira recebimento (UpSeller, Base.com).
- **Faltam devoluções, contagem por prateleira e sugestão de onde guardar** (Base.com).
- **Bastidores:** não há testes automáticos antes de publicar e o teste da tela já está quebrado. Também não há painel que mostre se algo parou.

---

## 3. Sugestões priorizadas

### Fazer agora

#### 1. Saber quantos pedidos passam pelo WMS e parar de apagar o histórico
- **Problema na operação:** São cerca de 100 pedidos por dia e uns 35 por semana aparecem no WMS. Hoje não dá para saber quais saíram por fora, nem de que transportadora ou de que dia. Quando um pedido sai da lista "a separar" sem ter sido separado, ele é apagado. Os separados também são apagados depois de 30 dias, então o "90 dias" dos Indicadores mostra no máximo 30, sem avisar. Uma reclamação do ML ou da Shopee que chega depois de 30 dias já não mostra quem separou nem quem conferiu.
- **O que fazer:** Marcar o pedido como "saiu sem passar pelo WMS" em vez de apagar, deixando de fora os cancelados. No Início do admin, mostrar algo como "Ontem: 62 de 98 pedidos passaram pelo WMS", por dia e por transportadora. Guardar os separados por 18 meses (cabe: o banco usa 17 MB de 500 MB). Ampliar o "Todos os separados", que já existe, para achar pedidos antigos. Registrar também quando uma linha foi confirmada à mão, sem endereço.
- **Impacto:** alto · **Esforço:** pequeno
- *Ressalva:* para separar o total do Bling por transportadora, é preciso guardar a transportadora ao ler as vendas.
- *Onde:* core.js:1032 (apaga), 1034, 1035 (apaga após 30 dias), indicadores em core.js:567-602; a tabela `vendas` já tem todos os pedidos do Bling.

#### 2. A trava do Checkout do Bling passa a ser decidida pelo admin, não pelo PC
- **Problema na operação:** No PC da bancada, qualquer pessoa desliga a trava "pedido não separado" na engrenagem da extensão, e o WMS não fica sabendo. É um caminho provável para a adesão baixa. Os textos da extensão mandam tocar em "Atualizar do Bling", que não existe mais. A v2.6.1 continua sem instalar no PC.
- **O que fazer:** Definir em Ajustes › Separação (só o admin muda) se a trava vale, e a extensão obedece. A opção local fica só para quando o WMS estiver fora do ar. Registrar quem fechou o aviso sem separar e qual pedido. Corrigir os textos. Instalar a v2.6.1 na mesma pasta, para não perder as configurações.
- **Impacto:** alto · **Esforço:** pequeno
- *Observação:* isso só importa enquanto o Checkout do Bling estiver em uso. Com 5 a 7% de adesão, tudo indica que está.
- *Onde:* extensao/src/content.js:243, 270-271; options.js:142/150; core.js:1131, 1947-1965.

#### 3. A contagem do dia volta para a rotina
- **Problema na operação:** Foram 4 contagens em 30 dias. A última atualização (commit d379426) tirou o card "Contagem de hoje" do Início, e quem não tem acesso aos Indicadores não vê nada de contagem. O "Recontar" empurra o produto para o fim da fila, umas 6 semanas depois. Por isso a Estufa UV (−7 e −6) nunca foi recontada.
- **O que fazer:**
  - Pôr no Início um bloco "Hoje", com o que falta: "contar 3 de 5 (~10 min)", "guardar N produtos sem endereço", "N aprovações esperando", "N pedidos atrasados". O bloco some quando tudo estiver feito.
  - Mandar um aviso no celular uma vez por dia, num horário calmo que vocês escolhem.
  - Baixar a meta padrão de 8 para 4 ou 5 por dia até virar hábito.
  - Quando o admin pedir recontagem, o produto volta ao topo da lista no dia seguinte, com a marca "Recontagem" e a observação do admin.
- **Impacto:** alto · **Esforço:** pequeno
- *Onde:* index.template.html:2242-2318 (Início); core.js:139 (meta 8), 1552 (o aviso só sabe abrir a Separação), 2034 (ordem da fila), 2090 e 2131 (recontar não volta o produto).

#### 4. Aprovar contagem com informação, não no escuro
- **Problema na operação:** O card de aprovação mostra só "Bling / Contado / Ajuste". A observação de quem contou nunca chega ao admin, nem o aviso "Correção pela aba Produtos". O valor em R$ da diferença também não aparece, embora a regra 2 diga que deveria. Os Indicadores escondem as recusadas, então a tela diz "Nenhuma contagem" quando houve 4. Há uma hipótese a confirmar: a contagem compara com o saldo do Bling naquela hora, e um pedido já separado que o Bling ainda não baixou vira uma "falta" falsa. Isso levaria o admin a recusar.
- **O que fazer:**
  1. Antes de tudo, confirmar no Bling **em que momento** o estoque baixa (na nota ou na situação do pedido), olhando as 4 contagens recusadas.
  2. Mostrar na aprovação: a observação, a origem (Contagem do dia ou Produtos), a diferença em R$, as 3 últimas contagens e o que mexeu no produto desde então.
  3. Mostrar "em pedidos em andamento: Z · diferença provável: W".
  4. Criar o botão "Aprovar outro número", para quando o admin conferiu pessoalmente.
  5. Nos Indicadores, mostrar "feitas · certas · com diferença · recusadas (motivo) · pendentes".
- **Impacto:** alto · **Esforço:** pequeno (passos 2, 4 e 5) a médio (passo 3)
- **Visto em:** Linnworks (avisa ou trava a contagem de produto com separação em andamento)
- *Onde:* core.js:2094-2095 (não traz a observação), 1503, 586 (esconde as recusadas), 2061-2082; index.template.html:4941-4967.

#### 5. Endereçar o armazém sem tarefa extra
- **Problema na operação:**
  - São 26 de 44 produtos ligados sem endereço e 12 de 140 endereços ocupados.
  - Na separação, o passo "Sem endereço" diz "depois guarde numa prateleira", e esse "depois" não acontece. Bipar uma etiqueta nesse passo não faz nada.
  - Na contagem, produto em vários endereços recebe só "conte todos e some".
  - A lista "Sem endereço" mostra o que não precisa de endereço (caixa de película, que é pega no filme; kit de acessórios; cópias da Shopee; produtos sem SKU) e esquece o filme desligado de uma caixa ligada. O número do Início e o da lista não batem.
- **O que fazer:**
  - Na separação: "Bipe a etiqueta da prateleira de onde você pegou". O produto já fica com esse endereço como principal, e o botão "Não está em prateleira" pula o passo.
  - Na contagem: bipar a etiqueta de cada endereço e informar quanto há em cada um. O WMS soma sozinho.
  - Fazer uma lista única de "precisa de endereço", com a mesma regra da separação, usada no Início, nos Indicadores e na lista.
  - Em cada produto da lista, sugerir a prateleira vazia mais perto, com o botão "Guardar aqui" e o contador "faltam N". A sugestão já existe no Recebimento.
- **Impacto:** alto · **Esforço:** pequeno (separação e lista) a médio (contagem e sugestão)
- **Visto em:** Bling (a conferência pelo app mostra a localização), Base.com (inventário por local e sugestão de posição), Cin7 Core (guardar pelo celular)
- *Para operador:* conferir a permissão da tela Endereços.
- *Onde:* index.template.html:3323, 3353-3363, 2842, 4540-4559; core.js:729-732, 592-594, 1623-1628, 2157.

#### 6. Saída rápida sem o X de "saldo reservado"
- **Problema na operação:** Houve 9 saídas com erro. O operador lança sem o WMS checar o saldo livre. O admin aprova, o Bling recusa porque o produto está reservado para pedidos, o lançamento vira erro e **some de Aprovações** sem botão para tentar de novo. O operador acha que a baixa foi feita, e a prateleira e o Bling ficam diferentes.
- **O que fazer:**
  - Checar o saldo livre já no momento em que o operador lança, com uma mensagem sem números, para manter a contagem cega: "O Bling não deixa tirar agora: há pedidos reservando este produto".
  - Criar em Aprovações o bloco "Erros para resolver" (30 dias), com "Tentar de novo" e a lista dos pedidos que seguram o produto.
  - Revisar à mão as 9 saídas que deram erro.
- **Impacto:** alto · **Esforço:** médio
- **Visto em:** Olist e UpSeller (mostram "disponível = físico − reservado")
- *Onde:* core.js:796, 805-811, 2112-2113, 2093-2097; index.template.html:2780-2782.

#### 7. Brindes que baixam de verdade, sem misturar pedidos na planilha
- **Problema na operação:** Com 0 brindes mapeados, nenhum brinde baixa no Bling e o estoque deles está errado. O texto sem produto vira só um aviso na tela e se perde. Há outro problema: a planilha PEDIDOS procura só pelo **nome do cliente**. Um lojista com 2 pedidos em EXPEDIÇÃO tem os brindes dos dois mostrados juntos, e o Concluir marca **as duas linhas** como PEDIDO PRONTO, inclusive a do pedido que ainda nem foi separado.
- **O que fazer:**
  - Guardar cada texto de brinde que chegou sem produto, com quantas vezes apareceu e o último pedido.
  - Em Ajustes › Brindes, criar a seção "Textos sem produto (N)", dos mais frequentes para os menos, com a ligação ao produto em um toque.
  - No Início do admin, mostrar "N brindes saíram sem baixa nesta semana".
  - Na planilha, filtrar pelo número do pedido (se der para criar essa coluna) ou, quando houver mais de uma linha, perguntar qual é.
  - Relançar baixas antigas só se o admin pedir.
- **Impacto:** alto · **Esforço:** pequeno (a parte da planilha exige mudar o script da própria planilha)
- *Onde:* core.js:1193-1196, 1966-2024 (salvar apaga e regrava a tabela), 1149, 1241; legado/planilha-pedidos/Codigo.gs:42-71.

#### 8. Nada some depois do "Concluir"
- **Problema na operação:** A tela final diz "bancada 1", mas quem conferiu não sabe se a etiqueta saiu. Se o PC estiver desligado, com o Chrome fechado ou a impressora sem papel, a fila acumula em silêncio até a coleta. Quando a situação no Bling, a etiqueta, o brinde ou a planilha falham, o aviso aparece uma vez e some com o Enter. O manual só diz "resolva à mão".
- **O que fazer:**
  - A bancada avisa que está ligada a cada consulta à fila.
  - A tela final acompanha a impressão por uns 30 s e mostra "Impresso às 14:02" ou "Bancada 1 sem sinal há 6 min: mandar para a bancada 2?".
  - Na Separação, aparece um aviso vermelho quando uma impressão está parada há mais de 2 min.
  - As falhas do Concluir ficam guardadas no pedido, num bloco "N conferidos com pendência", com "Tentar de novo" para cada tipo de falha e "resolvido por fora".
- **Impacto:** alto · **Esforço:** pequeno (aviso da bancada) a médio (pendências)
- *O que já existe:* "Imprimir de novo" e "Mandar p/ bancada 2", que só reimprimem o que já está na fila.
- *Onde:* core.js:1746-1791, 1191-1243, 1186-1189; index.template.html:3497-3521, 3745-3779.

### Próximos meses

#### 1. Bastidores: proteger e vigiar o que já funciona
- **Problema na operação:**
  - **Chave do app (fazer esta semana, 15 min):** se a chave que assina o app Android estiver só no "cache" do GitHub, ela é apagada depois de 7 dias sem uso. Aí o GitHub cria outra chave em silêncio, os celulares recusam a atualização e seria preciso reinstalar o app em todos. Não consegui verificar se os segredos já estão cadastrados.
  - Foram 219 envios direto para o site em novembro, sem nenhum teste automático. O teste da tela já está quebrado, porque procura o card da contagem que saiu do Início.
  - O backup é semanal, leva as senhas e chaves do Bling, do Melhor Envio e do Firebase em texto aberto, e nunca foi testado.
  - Nenhuma tela mostra se algo parou.
- **O que fazer:**
  - Conferir em GitHub › Settings › Secrets os segredos `ANDROID_KEYSTORE` e `ANDROID_KEYSTORE_PASSWORD`. Se não existirem, cadastrar. Fazer a montagem do app falhar em vez de criar uma chave nova, e guardar uma cópia da chave fora do GitHub.
  - Rodar os testes a cada envio e publicar só se passarem. Corrigir o teste da tela e cobrir separação → conferência → bancada.
  - Fazer backup diário, sem as senhas em texto aberto, com um teste de restauração no mesmo processo.
  - Criar o painel Administração › Saúde: erros guardados, busca automática, Bling, impressão parada, saídas com erro e último backup. Depois de 3 falhas seguidas, mandar aviso ao admin. Integrações já mostra parte disso.
- **Impacto:** alto · **Esforço:** pequeno (chave e backup) a médio (testes e Saúde)
- *Onde:* .github/workflows/apk.yml:30-35, 73-81; backup.yml:11, 38, 41; test/ui.py:127; core.js:2262-2265, 1285-1291.

#### 2. Fila pela hora da coleta e atraso que respeita o expediente
- **Problema na operação:** A lista segue a data da venda. O card não mostra há quanto tempo o pedido espera nem quando é a coleta. O atraso conta horas corridas: o pedido que entra na sexta às 17h está "atrasado" no sábado às 17h, e na segunda chega uma enxurrada de avisos que ensina a equipe a ignorá-los.
- **O que fazer:**
  - Cadastrar em Ajustes › Separação o horário de coleta de cada transportadora.
  - Ordenar a fila por "sai na próxima coleta" e, depois, pelo mais antigo.
  - Pôr no card "há 5 h · coleta 16:00 · faltam 40 min", em vermelho com menos de 1 h.
  - Contar o atraso só em horas de expediente, com limite por transportadora (ex.: Shopee e ML 12 h úteis).
  - Ver se o Bling traz a data-limite de envio do ML e da Shopee (não verificado).
- **Impacto:** alto · **Esforço:** médio (o atraso por expediente é pequeno)
- **Visto em:** UpSeller (ordena pelo tempo restante para envio), ShipHero (separação em ondas)
- *Onde:* core.js:1056-1057, 1044-1052; index.template.html:3196-3202, 3780-3781.

#### 3. Nota e etiqueta checadas antes de o pedido chegar à bancada
- **Problema na operação:** Só no Concluir o WMS descobre que a nota não foi autorizada ou que a etiqueta ainda não existe, e aí a caixa fica fechada e parada. O Concluir também faz várias consultas seguidas ao Bling, então a pessoa espera alguns segundos a cada pedido.
- **O que fazer:** Quando o pedido vira SEPARADO, ou ao abrir a conferência, checar a nota e a etiqueta e mostrar "sem nota no Bling" ou "etiqueta ainda não gerada" no card. Guardar os dados da DANFE já lidos, para que o Concluir só mande imprimir. É preciso fazer isso em poucas consultas por vez, por causa do limite do plano gratuito.
- **Impacto:** alto · **Esforço:** médio
- *Onde:* core.js:1199-1201, 1216-1222, 1264-1274, 1288-1289.

#### 4. Avisos no celular para a pessoa certa, na hora certa
- **Problema na operação:**
  - Todo pedido novo toca com som em todos os celulares, 24 horas por dia, inclusive de madrugada, no domingo e para quem não separa. O caminho natural é a pessoa desligar as notificações e perder também as importantes.
  - O aviso de atraso só funciona com o app aberto.
  - O admin não recebe aviso de aprovação parada.
  - Sair do app não tira o aparelho da lista de avisos.
- **O que fazer:**
  - Silêncio fora do expediente, com um resumo na abertura ("14 pedidos chegaram desde ontem").
  - Mandar só para quem tem a tela Separação.
  - Criar avisos novos: pedido atrasado, aprovação parada há mais de 4 h, bancada sem sinal, integração caída, produto que entrou em "comprar agora" ou chegou ao "pedir até".
  - Cada pessoa escolhe os avisos em Configurações.
  - Sair do app tira o aparelho da lista.
- **Impacto:** alto · **Esforço:** médio
- **Visto em:** Base.com (ações automáticas com estoque baixo), Olist (alerta de pedido novo e de nível mínimo)
- *Onde:* core.js:1511-1560; index.template.html:2061-2101, 1935.

#### 5. Recebimento que serve para a compra da China
- **Problema na operação:**
  - A tela só começa com o XML da nota de um fornecedor, e na importação esse arquivo não existe do mesmo jeito.
  - Pior: ao concluir, o WMS **sempre** lança a entrada no Bling. Se a nota de entrada já lançou o estoque, **entra em dobro**, e nada impede isso.
  - A tela não fecha o pedido de compra, então o "a caminho" do Comprar fica parado.
  - Quem confere vê "contado / esperado", então a conferência não é cega.
  - A Entrada rápida tem o motivo "Compra / chegada de fornecedor", que passa por fora de tudo isso.
- **O que fazer:**
  - Começar pela lista de pedidos de compra em aberto e de notas de entrada do Bling, sem arquivo.
  - Fazer a pergunta obrigatória "O Bling já deu entrada por esta nota?". Se sim, a tela só confere e guarda nas prateleiras.
  - Fechar o pedido de compra no Bling, depois de confirmar na documentação como fazer e de vocês aprovarem, porque mexe no Bling.
  - Conferência cega para quem não vê saldo.
  - Na Entrada com motivo "Compra", pedir a nota e oferecer "Abrir no Recebimento".
  - Manter o XML para compras nacionais.
- **Impacto:** alto · **Esforço:** grande
- **Visto em:** UpSeller (recebimento total ou parcial do pedido de compra), Base.com, ShipStation (Premium), Bling (check-in por XML)
- *Onde:* index.template.html:3797-3846; core.js:1587, 1715-1722, 1377-1379, 832-846.

#### 6. Comprar: lista compartilhada, "já pedi" e a venda que a falta esconde
- **Problema na operação:**
  - Os produtos marcados ficam só no aparelho: o que o Danilo marca no PC, o Eduardo não vê no celular.
  - Depois que a lista vai para o fornecedor, o produto continua vermelho até alguém criar o pedido de compra no Bling. Com o acesso a "Pedidos de Compra" ainda pendente, o "a caminho" fica em 0 e há risco de comprar duas vezes.
  - Nos dias em que o produto esteve zerado, a venda cai e a média cai junto. Com 6 meses de prazo, uma falta puxa a próxima.
- **O que fazer:**
  - Guardar a lista de compra no WMS, com as etapas rascunho, enviado e recebido.
  - Contar "enviado ao fornecedor" como a caminho provisório.
  - Mandar aviso no celular no dia do "pedir até".
  - **Começar já** a guardar uma foto diária do saldo. Com 30 dias ou mais de fotos, calcular a venda só nos dias com estoque e mostrar "esteve zerado N dias nos últimos 90".
- **Impacto:** alto · **Esforço:** médio
- **Visto em:** UpSeller (a sugestão vira pedido em um clique), Base.com, Ordoro
- *Onde:* index.template.html:4588-4589; core.js:1372-1395, 1401-1427.

#### 7. Curva ABC de verdade para decidir onde guardar e o que contar mais
- **Problema na operação:** A curva ABC vem só dos pedidos separados no WMS, que são 5 a 7% das vendas e no máximo 30 dias de histórico. A classe A e o aviso "longe" saem distorcidos. A contagem trata igual um filme que sai muito e um tapete que sai uma vez por mês.
- **O que fazer:**
  - Calcular a ABC pelas vendas do Bling: 12 meses, todos os canais, sem cancelados, com a cópia de anúncio virando o produto principal e a caixa virando o filme.
  - Fazer também uma ABC por número de pedidos.
  - Criar a lista "Trocar de lugar", com a prateleira vazia mais perto já sugerida. Agora, com 12 de 140 endereços ocupados, é a hora certa.
  - Contar com frequência por classe (ex.: A a cada 7 dias, B a cada 21, C a cada 60). Isso muda a regra 5 e precisa do aval de vocês.
- **Impacto:** alto · **Esforço:** pequeno (ABC) a médio (troca de lugar e contagem por classe)
- **Visto em:** Base.com (sugere a posição ideal), ShipHero (slotting e contagem com painel do gestor)
- *Onde:* core.js:570-585, 1404-1413, 2031-2035.

#### 8. A separação ajuda a manter o estoque certo
- **Problema na operação:**
  - Quando a conta da prateleira chega a 0, o produto sai do endereço sem ninguém olhar.
  - Não existe o botão "não achei".
  - **Reabrir uma separação não devolve a quantidade da prateleira.** Ao separar de novo, desconta outra vez, e o produto pode sumir do mapa.
  - O "Acertar saldo" não conta como contagem: o produto volta para a fila como se nunca tivesse sido conferido.
- **O que fazer:**
  - Quando a prateleira chegar a 0 (ou a pouco), perguntar "A prateleira ficou vazia?". A resposta vira uma contagem.
  - Criar o botão "Não achei / faltou", que manda para a reserva e põe o produto na contagem do dia.
  - Ao reabrir, perguntar "Os produtos voltaram para a prateleira?" e devolver a quantidade.
  - O acerto de saldo passa a valer como contagem aprovada.
- **Impacto:** médio a alto · **Esforço:** médio (reabrir e acerto: pequeno)
- **Visto em:** Linnworks (resolve o conflito entre contagem e separação). O "não achei" é prática comum de WMS, mas não foi verificado numa fonte específica.
- *Onde:* core.js:1839-1853, 1941-1945, 849-867.

### Para pensar depois

#### 1. Bancada e separação mais rápidas quando o volume pelo WMS crescer
- **O que é:** Lote sugerido sozinho pelo tipo de pedido, por exemplo todos os pedidos de uma caixa só juntos. Uma posição numerada para cada pedido no carrinho, ou separar direto na caixa de envio 11–55 que a tela já calcula. Conferência em massa de pedidos de 1 item: bipa a caixa, o WMS escolhe o pedido mais antigo e manda a etiqueta. Som e voz na bancada (o PC não vibra; isso é barato e pode vir antes). Lista de reposição da prateleira principal a partir da reserva, quando o armazém encher.
- **Por que depois:** Com 5 a 7% dos pedidos no WMS, a velocidade ainda não é o gargalo.
- **Impacto:** médio · **Esforço:** pequeno a médio
- **Visto em:** Veeqo, UpSeller, Logiwa, ShipHero (lotes por perfil); Bling, Olist, ANYMARKET (conferência por produto único); ShipStation (separar direto na caixa); UpSeller (voz); ShipHero e Linnworks (reposição)

#### 2. O fim da linha: devoluções, coleta e prova
- **O que é:** Uma tela de Devolução ligada ao pedido original, com "volta ao estoque" ou "avariado", endereço e entrada no Bling. Um romaneio de coleta por transportadora: bipar cada pacote na entrega ao motorista, imprimir a lista para assinar e ver o pedido conferido que não saiu. Histórico da conferência como prova em reclamação de "veio faltando", com foto opcional, comprimida e apagada em poucos dias por causa do limite gratuito.
- **Impacto:** médio · **Esforço:** médio
- **Visto em:** Base.com e Magis5 (devoluções), Estoca (manifesto de postagem), Olist (etiquetas por transportadora), UpSeller (histórico e prova de envio)

#### 3. Números da expedição e relatórios para o Danilo
- **O que é:** Guardar a caixa usada, os bipes errados, o início da conferência e o peso. Indicadores do tempo da entrada até a conferência por transportadora, de erros por quem separou e do consumo de caixas de envio, com sugestão de compra de embalagem. "Baixar Excel" em Indicadores, Saídas, Aprovações, Separados e Histórico (hoje só o Comprar tem). Resumo semanal na segunda de manhã.
- **Impacto:** médio · **Esforço:** pequeno a médio
- **Visto em:** ShipHero e Veeqo (painéis por separador)

#### 4. Comprar mais refinado
- **O que é:** Um limite para pedidos de atacado fora da curva: mostrar as 3 médias e permitir "ignorar este pedido no cálculo". Hoje um lojista que compra 20 caixas de uma vez pode inflar uma compra de quase um ano. Prazo próprio por produto ou fornecedor. Custo estimado da compra, só no WMS e nunca lançado no Bling. Criar o pedido de compra no Bling com um toque, o que exige permissão de escrita e a confirmação de vocês.
- **Impacto:** médio · **Esforço:** médio
- **Visto em:** UpSeller, Base.com, Ordoro, ShipStation

#### 5. Decisões que dependem de vocês
- **O que é:**
  - **Componentes de kit na contagem:** que os 13 componentes de kits de acessórios (ESP-G, LIMPATELA250, TAPAPOIO…) entrem na contagem sozinhos, como já acontece com o filme. Muda a regra 6 e é uma pendência desde 16/11.
  - **Endereço no Bling:** gravar o endereço principal no campo de localização do produto, para que ele apareça nas telas do Bling. Exige permissão de escrita de Produtos e confirmar que não sobrescreve o cadastro.
  - **Contagem por classe:** a contagem por curva ABC do item 7 dos próximos meses.
- **Impacto:** médio · **Esforço:** pequeno a médio
- **Visto em:** referência geral de mercado (campo "Localização" do Bling)

#### 6. Internet ruim e segurança da entrada
- **O que é:**
  - Trazer para o próprio site as bibliotecas que hoje vêm de 4 serviços de fora (sem o leitor de PDF, a Bancada não imprime) e guardar a tela no aparelho, para abrir na hora.
  - Imprimir a lista de separação pela rota, como plano B quando o celular ou a internet falham.
  - Separação que continua sem sinal, só depois de medir se o problema é real (separar uma linha já é seguro de repetir).
  - Bloqueio por aparelho: hoje alguém de fora consegue travar o admin por 24 h errando 20 PINs.
  - PIN de 6 dígitos para admin e registro de quem mexeu em usuários, configurações e produtos.
- **Impacto:** médio · **Esforço:** médio a grande
- **Visto em:** Olist, ANYMARKET, UpSeller (lista impressa)

---

## 4. Adoção: como fazer a equipe usar

Os números de 24/11 mostram que os recursos existem, mas não viraram rotina. O que fazer, inclusive fora do código:

**Decisão e meta (Danilo)**
- Definir uma data a partir da qual nenhum pedido sai sem estar SEPARADO no WMS, e deixar a trava do Checkout ligada pelo admin (sugestão 2).
- Começar por um grupo: por exemplo, Shopee e Mercado Livre, que já imprimem etiqueta pelo WMS. Ampliar uma transportadora por semana.
- Ter uma meta visível. A sugestão de um revisor é 80% dos pedidos pelo WMS em 30 dias, mas a meta é de vocês. Até o indicador existir, o Eduardo compara à mão, por uma semana, os pedidos do dia no Bling com os separados no WMS.
- Fazer uma conversa semanal de 15 min com 3 números: % de pedidos pelo WMS, contagens feitas sobre planejadas e % de produtos com endereço.

**Endereços (uma manhã)**
- Fazer um mutirão para os 26 produtos sem endereço, começando pelos que mais vendem e guardando os de maior saída perto da Rua 3 e da bancada.
- Imprimir as etiquetas A/B (Endereços › Etiquetas) e marcar as metades.
- Depois disso, a sugestão 5 mantém o mapa atualizado sozinha.

**Contagem**
- Dar à contagem um responsável e um horário fixo (ex.: 8h15), com meta de 4 a 5 produtos por dia durante 2 semanas.
- O admin decide as aprovações no mesmo dia e só recusa com um motivo escrito.
- Resolver primeiro a Estufa UV (−7 e −6) contando junto com quem contou, e usar esse caso para descobrir de onde vêm as "faltas" (pedido separado e ainda não baixado no Bling?).

**Brindes (dá para fazer hoje, sem programar)**
- Olhar a coluna BRINDES da planilha nos últimos 30 dias, listar os textos que a equipe usa e cadastrar cada um em Ajustes › Brindes.
- Padronizar como se escreve o brinde na planilha, por exemplo com uma lista fechada de opções no Google Sheets. É uma sugestão minha, que não está nos dados.

**Recebimento: atenção antes de usar**
- **Até a sugestão 5 dos próximos meses ficar pronta, não usem "Dar entrada no Bling" no Recebimento se a nota de entrada já lançou o estoque no Bling: a quantidade entraria em dobro.** Na próxima chegada da China, dá para usar o Recebimento só para conferir e guardar nas prateleiras.

**Saídas rápidas**
- Revisar as 9 saídas com erro. Se o produto saiu de fato, acertar pelo caminho de contagem e aprovação.
- Relembrar a equipe da regra 3b: item que está em pedido ou nota não vai pela Saída rápida.

**Pessoas e treinamento**
- Cadastrar cada funcionário com o próprio PIN. Pelo CLAUDE.md, só o "Eduardo" existe, e sem isso os indicadores por pessoa não servem para nada.
- Fazer um treino de 30 min por tela.
- Atualizar o manual, que está desatualizado em 3 páginas: `docs/manual/01-primeiros-passos.md` (item 4 repetido e uma tabela de permissões que não vale mais), `08-administracao.md` (fala em "seis abas", que desde 24/11 viraram Ajustes) e `10-problemas-comuns.md` (manda para "Administração › Separação").
- Depois, pôr um botão "?" em cada tela que abre a ajuda daquela tela.
- Criar no Início do admin um cartão "Implantação", com barra de progresso, que leva direto a cada pendência: funcionários, situações marcadas, permissões do Bling (Pedidos de Venda, Pedidos de Compra, Notas Fiscais, Logística), brindes, endereços, metades A/B, etiquetas, contagem dos últimos 7 dias, primeiro recebimento e extensão respondendo. O cartão some quando tudo fica verde.

**Permissões do Bling**
- Conferir se as permissões pendentes no CLAUDE.md já foram ligadas: Pedidos de Compra (sem ela, o "a caminho" do Comprar fica em 0) e Pedidos de Venda e Notas Fiscais.

---

## 5. Fontes (consultadas em 25/11/2026, salvo indicação)

**Brasil**
- Bling: https://www.bling.com.br/planos-e-precos · https://www.bling.com.br/funcionalidades/separacao-pedidos · https://vip.bling.com.br/impressao-automatica-de-etiquetas · https://ajuda.bling.com.br/hc/pt-br/articles/39430448474519-Como-utilizar-o-checkout-de-pedido-por-produtos-%C3%BAnicos-no-Bling · https://ajuda.bling.com.br/hc/pt-br/articles/37029128283927-Como-realizar-o-check-in-de-recebimentos-de-nota-de-entrada-no-Bling · https://ajuda.bling.com.br/hc/pt-br/articles/360050781314-Confer%C3%AAncia-de-estoque-por-leitura-de-c%C3%B3digo
- Olist ERP: https://olist.com/sistema-erp/ · https://ajuda.olist.com/separacao-de-produtos/separacao · https://olist.com/sistema-erp/separacao-e-expedicao/
- UpSeller: https://www.upseller.com/pt/blog-article-1103 · https://www.upseller.com/pt/help-doc-article-3538 · https://www.upseller.com/pt/order-fulfillment/ · https://www.upseller.com/pt/purchase-inventory/ · https://upseller.com/pt/pricing/ · https://upseller.com/pt/help-doc-article-2676 · https://www.upseller.com/pt/help-doc-article-2210
- Base.com: https://base.com/pt-BR/funcionalidades/wms/ · https://base.com/pt-BR/planos/ · https://base.com/pt-BR/ajuda/kbc/erp/bling/ · https://base.com/pt-BR/blog/integracao-de-marketplace-como-conectar-pedidos-picking-e-expedicao-com-a-base/
- ANYMARKET: https://marketplace.anymarket.com.br/picking-e-packing/
- Ideris: https://blog.bling.com.br/ideris-o-que-e/
- Magis5: https://magis5.com.br/ · https://lojaintegrada.com.br/loja-aplicativos/magis5
- Eccosys: https://apps.shopify.com/eccosys · https://www.nuvemshop.com.br/loja-aplicativos-nuvem/erp-eccosys
- Estoca: https://blog.bling.com.br/conheca-a-estoca/ · https://blog.bling.com.br/o-que-e-wms/

**Exterior**
- ShipHero: https://shiphero.com/software/brand-standard · https://software-help.shiphero.com/hc/en-us/articles/42708064687757-NEW-Replenishment-Beta-in-ShipHero-Mobile · https://www.shiphero.com/blog/enhanced-cycle-count-feature-coming-to-shiphero-wms · https://pricingsaas.com/companies/shiphero
- ShipStation: https://www.shipstation.com/pricing.md
- Veeqo: https://www.veeqo.com/warehouse-management-software/digital-picking · https://www.veeqo.com/us/warehouse · https://help.veeqo.com/en/articles/8306650-digital-picking-overview
- Linnworks: https://www.linnworks.com/features/warehouse-management · https://help.linnworks.com/support/solutions/articles/7000057004 · https://www.linnworks.com/pricing/ · https://www.itqlick.com/linnworks/pricing
- Logiwa: https://logiwa.com/pricing · https://selecthub.com/p/warehouse-management-software/logiwa-io/ · https://www.g2.com/products/logiwa-corp-logiwa/pricing · https://softwareconnect.com/reviews/logiwa-wms/
- Ordoro: https://ordoro.com/inventory-management-pricing · https://ordoro.com/pricing · https://www.capterra.com/p/132074/ordoro/pricing/
- Cin7 Core (pela busca, página oficial não aberta): https://www.cin7.com/pricing · https://www.g2.com/products/cin7-core/pricing · https://saascrmreview.com/?p=17455
- Zoho Inventory: https://www.zoho.com/inventory/pricing/ · https://help.zoho.com/portal/vi/community/topic/introducing-bin-locations?page=74
- inFlow: https://www.inflowinventory.com/software-pricing-inflow-2026

*Preços marcados "aprox." ou "não confirmado" vêm de páginas com valores inconsistentes, promoções ou fontes de terceiros. Confirmem com o fornecedor antes de qualquer decisão.*