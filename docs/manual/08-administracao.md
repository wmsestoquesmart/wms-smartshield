# Administração (admin)

Menu **Administração**, com seis abas.

## Integrações

**Bling**

1. No app privado "WMS Smart Shield" da Área do Integrador do Bling, cole o **link de redirecionamento** que esta aba mostra.
2. Cole aqui o **Client ID** e o **Client Secret** do app e clique em **Salvar credenciais**.
3. **Conectar ao Bling** abre o Bling para autorizar. Ao voltar, a tela mostra "Conectado".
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

- Jeito recomendado: **token pessoal**. No Melhor Envio: Integrações › Permissões de acesso › Gerar novo token. Cole aqui com o e-mail de contato técnico e salve. Esse token não precisa renovar.
- Alternativa: por aplicativo do Melhor Envio (Client ID, Secret e callback). O token dura 30 dias e o WMS renova sozinho.

**Extensão do Checkout**: mostra a **URL do WMS** e o **Token** para colar nas configurações da extensão.

## Produtos

- **Sincronizar produtos agora:** traz os produtos e detalhes do Bling. Vai em lotes; deixe a tela aberta até terminar.
- **Ligar e desligar** produtos (um por um ou "Ligar/Desligar os N filtrados"). Só os ligados aparecem na busca e na contagem. Exceção: o filme de uma caixa ligada aparece na busca mesmo desligado.
- Produto novo chega **desligado**. Sincronizar não muda o que você escolheu.

## Usuários

Criar, trocar PIN, tornar admin, desativar. Sempre precisa existir ao menos um admin ativo.

## Brindes

Liga o **texto do brinde** que aparece na planilha/Checkout (ex.: "espátula", "2x limpa-tela") ao **SKU** e quantidade. Sem esse mapa, o brinde não baixa do estoque.

## Separação

- **Pedidos que entram na separação:** escolha as situações do Bling. Sem nenhuma, nenhum pedido entra.
- **Buscar pedidos dos últimos N dias**, separado para situações em andamento e finalizadas.
- **Conferência na bancada:** para qual situação o pedido vai depois de conferido; URL e token do script da planilha PEDIDOS; liga/desliga a DANFE simplificada.
- **Avisos:** depois de quantas horas avisar pedido atrasado (padrão 24); conta de serviço do Firebase (notificações no celular) e botão **Mandar notificação de teste**.

## Regras

- **Produtos contados por dia** (padrão 8). A tela mostra em quantos dias o ciclo completo passa por todos os produtos ligados.
- "Como o WMS decide": resumo das regras da contagem.
