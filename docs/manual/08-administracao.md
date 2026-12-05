# Administração (admin)

Menu **Administração**, com duas abas: **Integrações** e **Usuários**. As outras seções desta página abrem pela engrenagem **Ajustes** de cada tela (veja abaixo).

> **Onde fica cada ajuste (24/11/2026):** a Administração ficou só com o que é geral para o WMS funcionar, Integrações e Usuários. O resto abre pelo botão **⚙ Ajustes** ao lado do título da própria tela (só administrador):
> - Separação › Ajustes: Pedidos e bancada (situações, bancada, planilhas, DANFE, avisos e Firebase) e Brindes.
> - Contagem do dia › Ajustes: produtos contados por dia (antes "Regras").
> - Produtos › Ajustes: sincronizar com o Bling, ligar/desligar produtos no WMS e Medidas.
> - Endereços › Ajustes: criar endereços e liberar os sem estoque.
> - Comprar › Ajustes: prazos da compra e recalcular.
>
> As seções abaixo continuam valendo; só mudou o caminho.

## Integrações

**Bling**

1. No app privado "WMS Smart Shield" da Área do Integrador do Bling, cole o link de redirecionamento que esta aba mostra.
2. Cole aqui o Client ID e o Client Secret do app e clique em **Salvar credenciais**.
3. **Conectar ao Bling** abre o Bling para autorizar. Ao voltar, aparece o aviso "Bling conectado" e o selo mostra "Funcionando".
4. Sempre que um escopo novo for ligado no app do Bling, clique em **Reconectar ao Bling**.

Escopos que o app do Bling precisa ter:

| Escopo | Para quê |
|---|---|
| Produtos (leitura), Depósitos | ler produtos e saldos |
| Controle de Estoque + Inserção | lançar entradas e saídas |
| Pedidos de Venda (leitura) e Gerenciar situações | separação e mudar a situação ao concluir |
| Integrações Logísticas | etiqueta de envio |
| Notas Fiscais | DANFE simplificada |
| Pedidos de Compra (leitura) | "a caminho" em Comprar |

**Melhor Envio** (etiquetas de quem envia pelo Melhor Envio)

Use de preferência o token pessoal. No Melhor Envio, vá em Integrações › Permissões de acesso › Gerar novo token, cole aqui com o e-mail de contato técnico e salve. Esse token não precisa renovar, mas **vence** (de 30 dias a 1 ano, conforme o que foi escolhido ao gerar).

**Válido até** (04/12/2026): ao colar o token, informe a data de validade que o painel do Melhor Envio mostra. Com ela, o selo diz "Funcionando · vence em N dias"; a partir de 7 dias antes, o selo fica amarelo, o Início do administrador mostra a faixa "O token do Melhor Envio vence em N dias" e os celulares dos administradores recebem **uma** notificação. Depois de gerar o token novo, cole-o com a data nova e o aviso some (ao colar o token, a data do token velho sai do campo; se deixar em branco, o token novo fica sem data). Se o Melhor Envio parar de responder por um tempo e voltar, o aviso de validade não chega de novo. Para corrigir só a data, mude o campo e toque em **Salvar** (sem colar o token de novo). Sem a data, nada muda: o WMS só descobre que venceu quando o Melhor Envio recusar.

Também dá para ligar por aplicativo do Melhor Envio (Client ID, Secret e callback). Nesse caso o token dura 30 dias e o WMS renova sozinho.

**Extensão do Checkout**: aposentada em 03/12/2026 ([decisão 0019](../decisoes/0019-extensao-do-checkout-aposentada.md)). A conferência é pelo celular, e o quadro com a URL e o token saiu desta aba.

**Quando uma integração cai** (03/12/2026): o selo de cada integração mostra se ela está **Funcionando** de verdade, e não só se um dia foi conectada.

- **Bling:** se o Bling recusar a renovação da conexão (ou responder "sem acesso" mesmo depois de renovar), o selo vira **Parou** em vermelho, com a hora e o motivo. Embaixo aparece a última vez que o Bling respondeu.
- **Melhor Envio:** se o token vencer ou for revogado, o selo vira **Parou**. Gere outro token no painel do Melhor Envio e cole aqui.
- **Busca automática de pedidos** (Separação › Ajustes › Avisos): fica verde só se está rodando. Vira vermelha se o agendamento do Supabase não chamar o WMS há mais de 10 minutos (o projeto pode ter sido pausado) ou se a busca falhar 3 vezes seguidas.
- O **Início do administrador** mostra uma faixa vermelha com o problema e o botão **Abrir Integrações**. Com o Firebase ligado, os celulares dos administradores recebem **uma** notificação quando o problema começa (não repete a cada 2 minutos; volta a avisar só se resolver e cair de novo).
- O aviso some sozinho quando a integração volta a responder.

## Produtos

- **Sincronizar produtos agora** traz os produtos e detalhes do Bling. Vai em lotes; deixe a tela aberta até terminar.
- **Sozinho** (03/12/2026): o WMS sincroniza todos os produtos toda madrugada (entre 0h e 6h, em pedaços, revezando com a busca de pedidos). Se alguém sincronizou à mão nas últimas 20 horas, pula aquele dia. E quando um pedido traz um produto que o WMS ainda não conhece (cadastrado no Bling depois da última sincronização), o WMS busca só ele no Bling na hora e a linha do pedido já aparece com o cadastro. SKU que não existe no Bling é tentado de novo só depois de 6 horas.
- Produto novo que chega assim aparece no **Início do administrador** ("N produtos novos chegaram do Bling desligados"), com **Ver os produtos** e **Já vi**.
- Ligue e desligue produtos um por um ou com "Ligar/Desligar os N filtrados". Só os ligados aparecem na busca e na contagem. A exceção é o filme de uma caixa ligada, que aparece na busca mesmo desligado.
- Produto novo chega desligado. Sincronizar não muda o que você escolheu.

## Usuários

Criar, trocar PIN, tornar admin, desativar. Sempre precisa existir ao menos um admin ativo. Ao **remover ou desativar** alguém, os celulares registrados no nome dessa pessoa param de receber os avisos de pedido novo (02/12/2026: antes continuavam recebendo, com o nome do cliente). Celular de usuário que não existe mais ou está desativado também não recebe.

**Nome** (03/12/2026): não pode haver dois usuários com o mesmo nome (maiúsculas, acentos e espaços não contam: "Maria" e "maría" são o mesmo). Para duas pessoas com o mesmo nome, use a inicial do sobrenome ("Maria S."). Para corrigir o nome de alguém, toque no usuário e mude em **Nome**: as saídas, contagens, separações e o resto do que a pessoa já fez passam para o nome novo, e ela continua vendo tudo em "minhas". Se já existiam dois cadastros com o mesmo nome antes desta regra, trocar o nome de um deles não leva o histórico (não dá para saber de quem é cada registro). Removido libera o nome: se outra pessoa for cadastrada com ele, verá o histórico do antigo como dela; prefira **desativar** quem saiu.

**PIN travado** (03/12/2026): a lista mostra "PIN travado" em quem errou o PIN 5 vezes. Toque no usuário e em **Destravar o PIN**. Quando o aviso diz que foi num aparelho que não é o dela, alguém tentou entrar de fora ou de um aparelho onde outra pessoa entrou por último: a pessoa continua entrando normal no aparelho onde ela entrou por último. Esses erros contam todos juntos, então quem tenta adivinhar o PIN de outro fica bloqueado por 1 hora e depois 24 horas, mesmo trocando de aparelho. Salvar o usuário (trocar PIN, nome ou acesso) também destrava.

**Lista de nomes na tela de entrar** (03/12/2026): só aparece em aparelho que já entrou no WMS com um PIN certo. Num celular ou computador novo a pessoa digita o nome uma vez.

**O que cada pessoa pode ver e fazer** (24/11/2026): toque no usuário e, em "O que pode ver e fazer", ligue ou desligue:
- Telas: Separação, Recebimento, Saída rápida, Entrada, Contagem do dia, Endereços, Produtos, Comprar, Indicadores e Aprovações (quem tem Aprovações também aprova). Para quem vai contar ou receber mercadoria, ligue Contagem do dia ou Recebimento.
- Ações: *Lançar direto no Bling* (entrada sem esperar aprovação, acertar saldo, dar entrada do recebimento; a saída rápida de operador **sempre vai para Aprovações**, mesmo com esta ação), *Ver o saldo do Bling* (na saída, na entrada e na aba Produtos; a contagem continua cega), *Excluir endereços e imprimir etiquetas* (também libera os endereços sem estoque) e *Criar endereços* (cria as ruas em Endereços › Ajustes). Essas duas últimas são separadas: dá para deixar alguém criar sem poder excluir. Quem tem uma delas vê a engrenagem **Ajustes** em Endereços, só com o que a permissão libera.

Toque em **Salvar o acesso**. A mudança vale quando a tela da pessoa recarregar. **Voltar ao padrão** devolve o acesso padrão do operador (Separação, Saída, Entrada, Endereços e Produtos, sem as ações; 03/12/2026: Contagem do dia e Recebimento saíram do padrão porque estavam sem uso, e quem já tinha o acesso escolhido à mão continua com ele). O administrador pode tudo e não tem essas chaves. O servidor também confere: mesmo que alguém tente abrir uma tela pelo endereço, sem a permissão não consegue. O Início acompanha: sem Entrada ou Saída rápida, os botões Nova entrada e Nova saída somem; sem Separação, some o quadro de pedidos para separar.

**Transportadoras na separação** (26/11/2026): na mesma janela, ligue só as transportadoras que a pessoa deve ver (Correios, Azul, Shopee, Mercado Livre, Braspress, Sem transportadora…; a lista traz também as que apareceram nos pedidos dos últimos 6 meses) e toque em **Salvar transportadoras**. A pessoa passa a ver só os pedidos delas na Separação, no Início, em Todos os separados, nos avisos de pedido atrasado e nas notificações de pedido novo do celular dela. Tudo desligado (ou **Ver todas**) quer dizer que vê todas. Vale para administrador também. Na lista de usuários aparece "· só Correios, Azul". O pedido de outra transportadora continua podendo ser aberto pelo número ou pela etiqueta (por exemplo, na conferência).

**Aviso de pedido novo no celular** (03/12/2026): só chega para quem tem a tela Separação ligada. O celular fica registrado no nome de quem entrou por último; quem toca em **Sair** (ou **Trocar de pessoa**) tira o celular da lista até alguém entrar de novo. **Celular compartilhado:** em Configurações (de cada aparelho), escolha depois de quanto tempo sem uso o celular pede o PIN de novo (Não pedir, 10 min, 30 min, 1 hora; no celular fixo no WMS começa em 30 min). Sem essa escolha, o celular não pede o PIN de novo enquanto o WMS estiver aberto nele.

## Brindes (Separação › Ajustes)

Liga o texto do brinde que aparece na planilha (ex.: "espátula", "2x limpa-tela") ao produto e à quantidade. Sem essa ligação, o brinde não baixa do estoque.

- **Produto:** no campo do produto, digite o nome ou o SKU e escolha na lista. Embaixo aparece o nome do produto escolhido; se o SKU não existe nos produtos do Bling, aparece o aviso em vermelho, e o **Salvar brindes** recusa (03/12/2026). Antes o erro só aparecia dias depois, como pendência num pedido já conferido. Produto novo no Bling: sincronize os produtos antes.
- **Textos da planilha sem produto** (03/12/2026): em cima da tabela ficam os brindes que chegaram em pedidos conferidos e não baixaram porque o texto não está ligado a nenhum produto, do mais frequente para o menos, com o último pedido. **Ligar a um produto** põe o texto na tabela para escolher o produto; o **X** tira da lista (quando não é brinde de estoque). Depois de ligado e salvo, o texto sai da lista sozinho.

## Separação (Separação › Ajustes › Pedidos e bancada)

- **Cada escolha vale na hora** (03/12/2026): não há mais os botões "Salvar", "Salvar conferência" e "Salvar aviso". Escolher as situações, a situação "depois de conferido", ligar/desligar a DANFE ou mudar os dias e as horas de atraso já grava (aparece "Salvo"). Só a planilha e o Firebase têm botão, porque levam token.
- Pedidos que entram na separação: escolha as situações do Bling. Sem nenhuma marcada, nenhum pedido entra.
- Buscar pedidos dos últimos N dias, com um valor para situações em andamento e outro para finalizadas.
- Conferência na bancada: para qual situação o pedido vai depois de conferido, a URL e o token do script da planilha PEDIDOS, a URL e o token do script da **planilha das máquinas** (02/12/2026; cada uma com o seu botão **Salvar planilha**, dentro de "Ligar/Trocar a planilha") e liga/desliga da DANFE simplificada. Para ligar a das máquinas: abra a planilha › Extensões › Apps Script, cole o arquivo `legado/planilha-maquinas/Codigo.gs` (as instruções estão no começo dele), rode `configurar`, publique como App da Web (acesso: qualquer pessoa) e cole a URL e o token aqui.
- **Aba Avisos** (ao lado de Brindes, desde 05/12/2026): os horários de coleta das transportadoras, o alarme antes da coleta e, logo abaixo, depois de quantas horas de expediente o pedido fica atrasado (padrão 24; seg–sex 8h–19h, sábado 8h–13h), conta de serviço do Firebase (notificações no celular) e o botão **Mandar notificação de teste**.
- **Horários de coleta** (04/12/2026, decisão 0024): até que horas o pedido precisa estar conferido para sair na coleta de cada transportadora (horário de Brasília). A Separação usa isso para pôr a lista na ordem da coleta, mostrar "coleta 11:00" em cada pedido e o resumo "Próxima coleta" no topo. Cada mudança é salva na hora (aparece "Horários de coleta salvos").
  - Os horários ficam em **grupos**: cada grupo tem um nome, as transportadoras (toque no campo para marcar; uma transportadora fica num grupo só, marcar num grupo tira do outro) e os horários.
  - Cada horário tem **Até** (o limite) e a caixinha **Sábado** (vale também no sábado). De segunda a sexta valem todos; no sábado só os marcados; domingo nenhum. Feriado conta como dia normal.
  - No grupo da Braspress, cada horário tem também **Abre às**: a coleta só pode ser pedida a partir dessa hora (13:30) até o **Limite** (14:15). O cartão mostra "coleta 13:30–14:15".
  - **+ Horário** acrescenta um horário (começa em 12:00: ajuste a hora), o **X** tira um horário, **Tirar** tira o grupo (as transportadoras dele ficam sem horário) e **Novo grupo** cria outro (escolha as transportadoras e a hora). Cada grupo tem um nome diferente: nome repetido ganha um número ("Novo grupo 2").
  - Transportadora que não está em nenhum grupo não tem coleta: os pedidos dela ficam depois dos que têm coleta no dia.
  - **Voltar aos horários de 04/12/2026** desfaz tudo: Shopee, Mercado Livre, J&T e Loggi 11:00 (com sábado); Correios 10:00 (com sábado) e 14:30; Melhor Envio (Azul, Latam, Jadlog) 10:30 (com sábado) e 16:00; Braspress das 13:30 às 14:15; Rodonaves 14:30.
  - **Alarme** (04/12/2026, decisão 0025): os mesmos horários disparam o alarme da coleta, 30 e 10 minutos antes de cada limite. Desde 05/12/2026 dá para mudar esses minutos na aba **Avisos** (ao lado de Brindes), em **Alarme antes da coleta** (1º, 2º e 3º aviso, de 1 a 180 minutos; vazio = não usa; cada mudança salva na hora) (no horário com **Abre às**: na abertura e 15 minutos antes do limite). Mudou um horário aqui, o alarme segue na hora. Vai para o celular (notificação pelo Firebase, configurado em Avisos acima) e para as telas abertas de quem tem a Separação, cada um só com as transportadoras que vê, e só quando há pedido daquela coleta. Como funciona para a equipe: [Separação e expedição](02-separacao-e-expedicao.md).
  - **Som próprio no celular:** vem com a versão do app montada depois desta mudança (o GitHub monta sozinho quando ela é publicada; o celular avisa que tem versão nova). Instale nos celulares (Configurações › Versão › Atualizar o app; no celular fixo no WMS, libere 10 minutos antes). Até atualizar, a notificação da coleta chega com o som comum. O som toca no volume de **alarme** do celular: confira se ele não está no mínimo.
  - **PC da Bancada:** para o alarme tocar sem ninguém ter tocado na tela, refaça o atalho do Chrome com o texto da tela Bancada › Como deixar a impressão automática (agora com `--autoplay-policy=no-user-gesture-required`).

## Medidas (Produtos › Ajustes)

Medida (comprimento × largura × altura, em mm) e peso (g) de cada produto. O WMS usa isso para escolher a caixa de envio, montar a caixa em 3D e somar o peso.

- Em cima fica **Vendidos sem medida**: produtos dos pedidos dos últimos 30 dias que ainda não têm medida. Toque em **Cadastrar**, meça o produto já embalado, do jeito que vai na caixa, e salve. Objeto redondo (rolo, tubo): deixe uma das medidas em 0.
- Embaixo fica **Com medida**: tudo o que já tem medida, com busca. "padrão" é o cadastro que já vem no WMS; "do WMS" foi cadastrado aqui. Tocar corrige, e o que é cadastrado aqui vale mais que o padrão.
- Filme avulso (folhas soltas) não precisa de medida: entra como as caixas de película dele.
- Só o administrador cadastra, e a medida vale na hora para todos os aparelhos.

## Contagem (Contagem do dia › Ajustes)

Produtos contados por dia (padrão 8). A tela mostra em quantos dias o ciclo completo passa por todos os produtos ligados. Em "Como o WMS decide" há um resumo das regras da contagem.

## Celular fixo no WMS (modo quiosque)

Para um celular da equipe abrir só o WMS (sem barra, sem outros apps, sem sair), o app WMS vira "dono do aparelho". Isso se faz uma vez por celular, com o celular ligado ao PC por cabo.

**Antes de começar**
- Instale a versão mais nova do app WMS no celular (Configurações › App Android).
- O celular **não pode ter nenhuma conta** (Google, Mi Account, Samsung…). Tire todas em Configurações › Contas. Em Xiaomi, saia também da Mi Account.
- Ligue as Opções do desenvolvedor (Configurações › Sobre o telefone › toque 7 vezes em "Versão do MIUI/HyperOS") e ative Depuração USB. Em Xiaomi, ative também Depuração USB (configurações de segurança). Ela pede Mi Account e chip: ligue a conta só para ativar essa opção, depois tire a conta, e o comando abaixo funciona.
- No PC, tenha o `adb` (Platform Tools do Android).

**Ligar o quiosque** (no PC, com o celular conectado e a depuração autorizada):

```powershell
adb shell dpm set-device-owner br.com.smartshield.wms/.AdminReceiver
```

Se aparecer "Success", abra o app WMS e o celular trava nele. O botão Início volta para o WMS, e as notificações de pedido novo continuam aparecendo. (Em qualquer celular, o app WMS esconde a barra de cima do Android, com hora e bateria. Para ver, puxe de cima para baixo; ela some de novo sozinha.)

**Atualizar o app num celular travado:** Configurações › "Celular fixo no WMS" › **Liberar por 10 minutos** (só administrador vê). Quando o app pedir atualização, ele libera sozinho por 5 minutos para o instalador do Android abrir. A trava volta quando o WMS abre de novo.

**Tela nova no celular travado:** o WMS percebe sozinho quando sai versão nova da tela e recarrega (o login continua) assim que estiver no Início ou na lista da Separação, sem janela aberta. Para forçar: Configurações › **Atualizar a tela agora** (vale em qualquer aparelho).

**Volume travado no máximo** (05/12/2026, app 1.12 em diante): no celular fixo no WMS, o volume de mídia, notificação, toque e alarme fica sempre no máximo, os botões de volume não abaixam e o modo silencioso/vibrar volta para o normal sozinho. Enquanto o celular está liberado (os 10 minutos), o volume fica livre. Num celular comum com o app, nada muda.

**"Não perturbe" desligado sozinho:** o Android pede uma permissão, dada uma vez em cada celular fixo: Configurações › "Celular fixo no WMS" › **Permitir desligar o "Não perturbe"**, ligue o WMS na tela que abrir e volte (o celular fica liberado 3 minutos para isso). Pelo PC também dá: `adb shell cmd notification allow_dnd br.com.smartshield.wms`.

**Desfazer:** Configurações › "Celular fixo no WMS" › **Desativar o modo quiosque**.

**Se der erro** ("Not allowed to set the device owner because there are already some accounts"), ainda há conta no celular: tire e repita. Se um dia precisar soltar o celular sem o app, a restauração de fábrica pelo modo de recuperação (botão de energia + volume) sempre funciona, mas apaga o celular.
