# 0007: Formato de endereço e posições A/B

## Situação
Aceita

## Data
2026-11-16 (formato); 2026-11-17 (regra de qual lado é A)

## Contexto
O estoque é organizado em ruas com prateleiras dos dois lados, várias de profundidade e até 3 níveis de altura. Muitas prateleiras têm dois produtos lado a lado.

## Decisão
- Código oficial `R1-LA-P2-3`: rua, lado (`LA` esquerda, `LB` direita), profundidade (da frente para o fundo), nível (1 a 3). A leitura aceita variações (`r1 la p2 3`, `R1LAP23`, `R1.LA.P2.3`).
- Dois produtos no mesmo endereço: posição **A** ou **B** (`metade` `E`/`D` no banco), com a letra no código (`R3-LA-P2-2A`). **A é a metade mais perto da P1**: de frente para a prateleira, no LA fica à esquerda e no LB à direita. Por padrão saem etiquetas A e B de todas as localizações.
- Cada produto tem um endereço **principal** e pode ter **reservas**.
- O WMS guarda a quantidade por endereço só como auxílio ([0001](0001-bling-e-o-estoque-oficial.md)).
- A ordem do caminho é rua, profundidade, lado, nível; ela define a rota da separação e a ordem da contagem.

## Alternativas
- **A sempre à esquerda de quem olha:** descartada em 17/11/2026; com A = mais perto da P1, a ordem A → B segue o sentido do caminho nos dois lados.

## Consequências
- Etiquetas de 100 × 21,4 mm, Code 128, na viga da frente, seta para cima.
- A separação exige a etiqueta exata só quando a prateleira tem dois produtos.
