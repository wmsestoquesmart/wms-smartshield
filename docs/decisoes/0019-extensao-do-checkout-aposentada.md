# 0019: Extensão do Checkout aposentada; a conferência é pelo celular

## Situação
Aceita (03/12/2026), pelo Danilo e pelo Eduardo. Completa a [0009](0009-expedicao-pelo-celular.md).

## Contexto
A extensão do Chrome "Calculadora de caixa" (`extensao/`) fazia no Checkout do Bling o que a conferência pelo celular já faz: mostra o brinde e dá a baixa, marca PEDIDO PRONTO na planilha, calcula a caixa e trava a conferência de pedido não separado. Ela estava parada desde 16/11, a versão nova (2.6.1) nunca foi instalada no PC da expedição e os textos dela mandavam para menus que não existem mais. Manter duas conferências abre risco de brinde baixado duas vezes (a chave do brinde depende de o nome do cliente e o texto chegarem iguais pelos dois caminhos) e dá trabalho dobrado.

## Decisão
A extensão está aposentada. A conferência oficial é pelo celular (Separação › Cheguei na bancada: conferir), e o Checkout do Bling não é mais usado para conferir.

O que foi feito, de forma conservadora:
- Saiu da tela o quadro "Extensão do Checkout" de Administração › Integrações (só mostrava a URL e o token para colar na extensão). Os textos que falavam em "Brinde colocado no Checkout" passaram a falar da conferência do pedido.
- A pasta `extensao/` **fica**: o `scripts/build.sh` cola na tela o cálculo de caixa (`extensao/src/packer.js`), o cadastro padrão de medidas (`extensao/src/catalog.json`) e a tabela filme → caixa (`DEFAULT_STRUCTURE` de `extensao/src/config.js`).
- O servidor continua respondendo às chamadas da extensão (`GET ?action=brinde` e `?action=separacao` com o token), porque o PC pode ainda tê-la instalada. O token continua na tabela `config`.

## Alternativas
- Deixar só a calculadora de caixa em 3D na extensão: a separação e a conferência do WMS já mostram a caixa e a montagem em 3D.
- Manter a extensão e levar a trava para o admin no WMS: só valeria se o Checkout continuasse em uso.
- Apagar a pasta e as chamadas do servidor: quebraria o build da tela e um PC que ainda tenha a extensão.

## Consequências
- Se o PC da expedição ainda tiver a extensão, ela deve ser removida em `chrome://extensions`, para o brinde não ser baixado pelos dois caminhos.
- **Atualização de 29/12/2026:** a porta do token foi fechada. `?action=ping|brinde|separacao` respondem "A extensão do Checkout foi aposentada" mesmo com o token certo, a menos que `config.EXTENSAO_LIGADA` seja `1` (para um PC que ainda use a extensão; só mexe quem tem acesso ao banco). O `?action=cron` não muda. Motivo: com o token (que ficou no PC da expedição) alguém dava baixa de brinde no Bling sem login.
- A página do manual `09-extensao-do-checkout.md` fica só como registro.
