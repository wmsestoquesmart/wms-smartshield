# 0013: Produto principal: cópias de anúncio e kits aparecem pelo produto de verdade

## Situação
Aceita

## Data
2026-11-23

## Contexto
Para cada anúncio da Shopee foi criada uma cópia do produto no Bling (BASIC-FOSCO-V1…V4, KIT-2-ESPG-V1, ESTILETE-KITV2, kit-3flanelas V10…), sem padrão de nome. Todas são kits virtuais: a baixa já cai no produto de verdade, mas o WMS mostrava a cópia (a lista de compra saiu com BASIC-FOSCO-V1) e tratava kit de acessório de 1 componente como "caixa" (ESP-G "em caixas de 7").

## Decisão
O WMS acha o principal pela estrutura do Bling, não pelo nome:
- **Filme** = SKU que começa com `FPR` (ou componente sem SKU, como os filmes de MacBook). **Caixa de película** = kit virtual de 1 filme.
- Entre caixas do mesmo filme com a mesma quantidade, a **principal** é a ligada no WMS (senão a mais antiga, menor id). As outras viram a principal.
- **Qualquer outro kit virtual** (kit de acessórios, cópia de anúncio de acessório) aparece como o que tem dentro: KIT-2-ESPG-V1 = 2× ESP-G.
- Vale em todo lugar: lista da Separação, linhas do pedido, conferência, caixa de envio e medidas, separados, Comprar (filme em caixas só pela caixa principal) e aba Produtos (kits e cópias não aparecem).

## Alternativas
- **Pelo nome (sufixo -V1, -KITV2…):** descartada, não há padrão.
- **Lista manual de pais e filhos:** descartada enquanto a regra pela estrutura acertar; seria preciso manter a cada anúncio novo.

## Consequências
- Caixa de película nova que deva ser principal precisa estar ligada no WMS (Administração › Produtos) se houver outra com o mesmo filme e quantidade.
- Pedido que já começou a ser separado mantém as linhas antigas; só os novos (e os não iniciados, ao abrir) usam o principal.
- CXCELL-CROMA e CX-STICKERS-AURORA50 apontam para o mesmo filme no Bling; como as duas estão ligadas, cada uma continua sendo ela mesma.
