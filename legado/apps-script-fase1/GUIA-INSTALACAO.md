# WMS Smart Shield: guia de instalação (Fase 1)

## O que tem na Fase 1

| Módulo | O que faz |
|---|---|
| **Login individual** | Cada pessoa entra com o próprio nome e um PIN. Toda baixa e todo ajuste ficam registrados com nome e horário. |
| **Saída rápida** | Bipe o produto (pelo leitor USB, pela câmera ou digitando), informe a quantidade e o motivo. A baixa entra no Bling na hora. Os motivos são: Uso interno, Perda/quebra, Demonstração, Brinde avulso e Outro. |
| **Kits** | Se você bipar uma caixa de película (kit), a baixa vai para os filmes que estão dentro dela. Exemplo: 2× CXCELHD50 dá baixa de 100× FPRCEL-HD. |
| **Baixa de brinde** | No Checkout, o clique em "🎁 Brinde colocado" dá baixa dos brindes no Bling pela extensão. A mesma baixa nunca é feita duas vezes. |
| **Contagem cíclica** | Todo dia o app separa de 5 a 10 produtos, começando pelos que estão há mais tempo sem contagem. A pessoa conta **sem ver o saldo**. Uma diferença pequena é ajustada sozinha. Uma diferença grande vai para aprovação. |
| **Aprovações** | O administrador aprova ou manda recontar. O ajuste aprovado lança só a **diferença**, então uma venda que aconteceu no meio do caminho não é apagada. |
| **Relatório de perdas** | Mostra quanto saiu sem venda, em R$, separado por motivo, por produto e por pessoa, além das faltas e sobras encontradas nas contagens. |

O Bling continua sendo o estoque oficial. O WMS só lê produtos e saldos e lança entradas e saídas. Todo lançamento leva a observação "WMS · motivo · pessoa".

---

## Passo 1: Planilha e código (5 min)

1. No Google Drive, crie uma planilha nova chamada **WMS Smart Shield**. Ela vai ser o banco de dados, com uma aba para cada tipo de registro.
2. Na planilha, abra **Extensões › Apps Script**.
3. No arquivo `Código.gs`, apague tudo e cole o conteúdo de **Codigo.gs**.
4. Clique em **+ › HTML** e crie um arquivo chamado exatamente **Index**. Cole nele o conteúdo de **Index.html**.
5. Abra **⚙ Configurações do projeto** e confira se o **fuso horário** é *(GMT-03:00) São Paulo*.
6. Volte ao editor, escolha a função **configurar** e clique em **Executar**. Autorize com a sua conta. Se aparecer "app não verificado", clique em *Avançado › Acessar*.

## Passo 2: Publicar o app (2 min)

1. Clique em **Implantar › Nova implantação**. Na engrenagem, escolha **App da Web**.
2. Em **Executar como**, escolha **Eu**. Em **Quem pode acessar**, escolha **Qualquer pessoa**.
3. Clique em **Implantar** e copie a URL que termina em **/exec**. Esse é o endereço do app.

> **Por que "Qualquer pessoa":** é para os celulares abrirem o app sem precisar de conta Google. O acesso continua protegido pelo login com PIN de cada pessoa.
>
> **Atualizações futuras:** use **Implantar › Gerenciar implantações › ✏️ › Nova versão**. Assim a URL continua a mesma.

## Passo 3: Ligar ao Bling (5 min)

1. No Bling, abra **Central de Extensões › Área do Integrador › Criar aplicativo**, do tipo **privado**.
2. Em **URL de redirecionamento**, cole a URL **/exec** do Passo 2.
3. Em **Escopos**, marque **Produtos**, **Estoques** e **Depósitos** (leitura e escrita).
4. Salve e copie o **Client ID** e o **Client Secret**.
5. Abra o app (a URL /exec) e crie o seu usuário administrador. Depois vá em **⚙️ Administração › Bling**, cole o Client ID e o Client Secret e clique em **Salvar credenciais**.
6. Clique em **Conectar ao Bling**, depois em **Abrir o Bling para autorizar**, e autorize. Deve aparecer "Bling conectado ✓".
7. Volte ao app e clique em **Sincronizar produtos**. Leva cerca de 1 minuto. Repita esse passo sempre que cadastrar um produto novo ou mudar um GTIN.

O app usa o depósito marcado como **padrão** no Bling.

## Passo 4: Usuários, brindes e regras

- **Usuários:** cadastre o nome e um PIN inicial de cada pessoa. Use "tornar admin" só para quem aprova ajustes e vê o relatório. Quando alguém sair da empresa, clique em **desativar**.
- **Brindes:** cadastre cada brinde **do jeito que ele aparece escrito na coluna BRINDES da planilha de pedidos**, com o SKU do Bling. Exemplo: *Plaquinha → PLAQUINHA*. Brinde que ainda não tem SKU precisa ser cadastrado no Bling e sincronizado antes.
  - O app entende quantidade escrita de vários jeitos: "2x Plaquinha", "Plaquinha x2", "Plaquinha 2un".
  - Também entende vários brindes no mesmo texto, separados por vírgula, "+", ";" ou "e".
- **Regras:** produtos por dia (padrão 8) e limite de ajuste automático (padrão: até 2 unidades **e** até R$ 50). Acima disso, a diferença vai para Aprovações.

## Passo 5: Ligar a extensão do Checkout

1. No app, abra **Administração › Extensão** e copie a URL e o Token.
2. Instale a extensão **2.5.0** e abra **⚙ › WMS**. Cole os dois campos, clique em **Salvar** e depois em **Testar conexão**.
3. A partir daí, o clique em "🎁 Brinde colocado" no Checkout mostra o aviso verde "brinde baixado no Bling". Se o brinde não estiver no mapa, aparece um aviso laranja pedindo a baixa à mão.

## Celulares

- **Android:** abra a URL no Chrome e use **⋮ › Adicionar à tela inicial**. O app ganha um ícone, como qualquer outro.
- **iPhone:** abra no Safari e use **Compartilhar › Adicionar à Tela de Início**.
- **Leitor de código de barras USB:** funciona em qualquer tela de leitura. É só bipar.
- **Câmera:** toque em 📷. Na primeira vez, o celular pede permissão para usar a câmera.

---

## No dia a dia

1. **Antes de começar:** faça **uma contagem geral** de tudo e ajuste o Bling. Sem isso, as primeiras semanas de contagem cíclica vão corrigir só o passado.
2. **Toda vez que um produto sair sem venda,** registre a saída rápida **na hora**. São 10 segundos.
3. **Todo dia,** a pessoa do estoque faz a "Contagem do dia". São de 5 a 10 itens, cerca de 10 minutos.
4. **Toda semana,** o administrador olha Aprovações e o Relatório. O relatório mostra quais produtos mais somem e por qual motivo.

## Problemas comuns

| Sintoma | Causa provável e solução |
|---|---|
| "Bling não conectado" | Refaça o Passo 3, itens 5 e 6. Se o problema voltar, confira se o app no Bling continua ativo. |
| "Produto não encontrado" ao bipar | O GTIN não está no Bling, ou os produtos não foram sincronizados. Cadastre o GTIN e clique em Sincronizar. |
| "Bling 400: …" ao dar baixa | O erro do Bling aparece na tela e fica registrado na aba *movimentos*. O caso mais comum é o depósito sem saldo. |
| A contagem do dia veio vazia | Os produtos ainda não foram sincronizados. Sincronize, e a lista é refeita sozinha. |
| A câmera não abre | Libere a permissão de câmera do navegador. Enquanto isso, use o leitor USB ou digite o código. |
| Esqueceu o PIN | Um administrador define um PIN novo em Administração › Usuários › PIN. |

## Onde ficam os dados

Os dados ficam nas abas da planilha **WMS Smart Shield**: *usuarios*, *produtos*, *movimentos*, *contagens* e *brindes*. Dá para filtrar, montar gráficos e exportar como qualquer planilha. **Não edite a aba usuarios à mão**, porque os PINs ficam guardados criptografados.
