# 0011: Melhor Envio conectado por token pessoal

## Situação
Aceita

## Data
2026-11-18

## Contexto
Pedido com frete comprado no Melhor Envio tem a etiqueta lá, não no Bling. A primeira integração foi por aplicativo (OAuth), mas o assistente de cadastro de app do Melhor Envio exige uma unidade de postagem perto do endereço, e Cianorte não tem.

## Decisão
Conectar de preferência por token pessoal (Integrações › Permissões de acesso › Gerar novo token), colado em Administração › Integrações. Fica `ME_REFRESH=PESSOAL` e não há renovação. A conexão por aplicativo continua disponível. O WMS acha o pedido pelo CPF/CNPJ do destinatário e pela chave da NF-e; se o envio foi comprado e não gerado, o WMS gera.

## Alternativas
- Só OAuth por aplicativo: bloqueado pelo requisito de unidade de postagem.

## Consequências
- O token pessoal vale pelo prazo que o Melhor Envio define ao gerar. Venceu, gera outro e cola.
- Quando o envio é achado no Melhor Envio, a etiqueta não é pedida ao Bling.
