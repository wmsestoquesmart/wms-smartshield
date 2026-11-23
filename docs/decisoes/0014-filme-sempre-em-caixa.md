# 0014: Filme aparece sempre como caixa; a baixa continua em filmes

## Situação
Aceita

## Data
2026-11-23

## Contexto
O estoque de verdade é o filme para recorte (SKU `FPR…`), mas na operação todo mundo pensa em caixas (de 25, 30 ou 50, conforme o produto). O WMS mostrava ora a caixa, ora o filme (dois itens na busca, contagem em filmes, filme avulso no pedido em folhas).

## Decisão
- **Filme** = SKU que começa com `FPR` e não é kit. Cada filme tem uma **caixa principal**: o kit virtual de 1 filme (ligada no WMS; senão a mais antiga). O tamanho vem do próprio kit no Bling.
- O filme aparece **sempre com o nome da caixa** e a quantidade em caixas com vírgula e os filmes ao lado: `1,2 cx (30 filmes)`.
- **No Bling tudo continua em filmes** (saída, entrada, acerto, contagem, separação): a caixa é só visual.
- Busca (Saída, Entrada): caixa e filme são **um item só**. Endereços continuam guardando a caixa.
- Saída, Entrada e Acerto: digita em **Caixas** (com vírgula) ou troca para **Filmes**; a escolha fica no aparelho.
- Contagem: o filme de uma caixa ligada **entra na contagem** (mesmo desligado) e conta-se **só em caixas** (12,6); o WMS converte para filmes.
- Separação: filme avulso vira a caixa principal (30 filmes = 1,2 cx), somado na mesma linha da caixa. Na conferência, o 2º bipe completa o 1,2.
- Aprovações, históricos, Início e aba Produtos mostram em caixas.

## Alternativas
- **Caixas + filmes soltos** ("1 cx + 5 filmes"): descartada pelo Danilo/Eduardo; ficou caixas com vírgula e os filmes ao lado.
- **Pelo nome da caixa na mão (lista):** desnecessária: o tamanho e a caixa vêm da estrutura do Bling.

## Consequências
- Filme sem caixa no Bling (ex.: FPRCEL-CROMA, cuja caixa aponta para o filme Aurora) continua aparecendo em filmes.
- Filme novo só ganha caixa quando o kit da caixa existir no Bling e for sincronizado.
