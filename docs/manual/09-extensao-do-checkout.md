# Extensão do Chrome "Calculadora de caixa" (aposentada)

> **Aposentada em 03/12/2026** ([decisão 0019](../decisoes/0019-extensao-do-checkout-aposentada.md)). A conferência é pelo celular (Separação › Cheguei na bancada: conferir), que já mostra o brinde, dá a baixa, marca PEDIDO PRONTO na planilha, mostra a caixa em 3D e imprime. Se o PC da expedição ainda tiver a extensão, remova em `chrome://extensions`, para o brinde não baixar pelos dois caminhos. Esta página fica só como registro.

**O resto desta página é só registro de como ela funcionava.** Não instale, não atualize e não configure a extensão de novo.

Ficava instalada no Chrome do PC da expedição e funcionava dentro do Checkout e da Nota Fiscal do Bling. A última versão foi a 2.6.1.

## O que ela faz

- Escolhe a menor caixa de envio em que o pedido cabe e mostra a montagem em 3D, passo a passo.
- Mostra a transportadora e o peso.
- Trava o leitor até alguém confirmar **"Brinde colocado"**. Aí avisa o WMS, que dá baixa do brinde no Bling uma vez só por pedido, mesmo que alguém confirme de novo.
- Trava a conferência de pedido que ainda não foi separado no WMS. O aviso tem "Fechar e sair do pedido", que recarrega o Checkout vazio. Se o WMS estiver fora do ar, ela só avisa, sem travar. Dá para desligar em ⚙ › WMS › Separação.
- Marca PEDIDO PRONTO na planilha quando a conferência chega a 100%.

Com a expedição pelo celular (conferência na bancada pelo WMS), o Checkout do Bling deixou de ser usado, e a extensão também. Tudo o que ela fazia o WMS faz na conferência.

## Caixas (C × L × A em mm)

| Caixa | Medidas |
|---|---|
| 11 | 205 × 150 × 70 |
| 22 | 260 × 190 × 90 |
| 33 | 355 × 150 × 190 |
| 44 | 335 × 210 × 60 |
| 55 | 372 × 262 × 255 |

A separação do WMS usa a mesma regra para mostrar a caixa de cada pedido.

## Configuração (⚙ da extensão) — só registro

- Planilha: URL e token do script da planilha PEDIDOS.
- WMS: URL e token (o quadro que mostrava esses dados em Administração › Integrações saiu com a aposentadoria).

## Atualizar sem perder as configurações — só registro

1. Substitua os arquivos **na mesma pasta** que o Chrome já carrega.
2. Em `chrome://extensions`, clique em **recarregar** na extensão.

Se carregar de outra pasta, o Chrome cria outra extensão, com as configurações vazias (caixas, medidas, planilha).
