# Extensão do Chrome "Calculadora de caixa"

Instalada no Chrome do PC da expedição. Funciona dentro do **Checkout** e da **Nota Fiscal** do Bling. Versão oficial: a deste repositório (2.6.1 ou mais nova).

## O que ela faz

- Escolhe a **menor caixa de envio** que cabe o pedido e mostra a montagem em 3D, passo a passo.
- Mostra a **transportadora** e o **peso**.
- **Trava o leitor** até alguém confirmar **"Brinde colocado"**; então avisa o WMS, que dá baixa do brinde no Bling (uma vez só por pedido, mesmo que confirme de novo).
- **Trava a conferência** de pedido que ainda não foi separado no WMS. O aviso tem "Fechar e sair do pedido", que recarrega o Checkout vazio. Se o WMS estiver fora do ar, ela só avisa, sem travar. Dá para desligar em ⚙ › WMS › Separação.
- Marca **PEDIDO PRONTO** na planilha quando a conferência chega a 100%.

Com a expedição pelo celular (conferir na bancada pelo WMS), o Checkout do Bling deixa de ser necessário; a extensão continua valendo para quem ainda confere por lá.

## Caixas (C × L × A em mm)

| Caixa | Medidas |
|---|---|
| 11 | 205 × 150 × 70 |
| 22 | 260 × 190 × 90 |
| 33 | 355 × 150 × 190 |
| 44 | 335 × 210 × 60 |
| 55 | 372 × 262 × 255 |

A separação do WMS usa a mesma regra para mostrar a caixa de cada pedido.

## Configuração (⚙ da extensão)

- Planilha: URL e token do script da planilha PEDIDOS.
- WMS: **URL** e **token**, copiados de Administração › Integrações › Extensão.

## Atualizar sem perder as configurações

1. Substitua os arquivos **na mesma pasta** que o Chrome já carrega.
2. Em `chrome://extensions`, clique em **recarregar** na extensão.

Carregar de outra pasta cria **outra** extensão, com as configurações vazias (caixas, medidas, planilha).
