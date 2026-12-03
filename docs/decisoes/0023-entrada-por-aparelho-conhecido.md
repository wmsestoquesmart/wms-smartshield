# 0023: Lista de nomes só em aparelho conhecido e bloqueio do PIN por aparelho

## Situação
Proposta (03/12/2026), feita na verificação geral de 01/12/2026 (usuários e segurança). Falta o aceite do Danilo e do Eduardo. Completa a decisão 0015 (o bloqueio que cresce continua igual, agora contado por aparelho) e a regra 9 do CLAUDE.md.

## Contexto
A tela de entrar recebia o nome e o código de todos os usuários ativos sem login, e o endereço do servidor está no repositório, que é público desde 30/11/2026. O bloqueio por PIN errado era por usuário: qualquer pessoa na internet conseguia travar todos os funcionários (5 erros = 5 minutos, 10 = 1 hora, 20 = 24 horas) e parar a expedição. Adivinhar o PIN é difícil; o risco era o bloqueio. Só "marcar o aparelho" pela tela não resolve: quem ataca de fora não manda a marca, ou inventa uma.

## Decisão
- Ao entrar com o PIN certo, o servidor dá ao aparelho um código aleatório (tabela `aparelhos`), que a tela guarda (`wms_aparelho`). Só o servidor cria esses códigos; um código inventado não vale.
- **Lista de nomes:** `estado` só devolve os nomes para aparelho conhecido. Os outros veem "Primeira vez neste aparelho" e digitam o nome (sem diferenciar maiúsculas, acentos e espaços). Aparelho que já estava com alguém logado quando isto entrou no ar vira conhecido sozinho, sem digitar.
- **Bloqueio por usuário e aparelho** (tabela `tentativas_pin`): o aparelho **da própria pessoa** (o último em que ela entrou) conta os erros dela à parte; todos os outros (desconhecidos, ou onde outra pessoa entrou por último) contam juntos, numa conta só. Quem tenta de fora, ou um colega que pega códigos novos de aparelho para tentar o PIN de outro, cai sempre na mesma conta e a escada sobe até 24 h; no aparelho dela a pessoa entra normal. O bloqueio que cresce (5 → 5 min, 10 → 1 h, 20 → 24 h) é o mesmo da 0015. Acertar o PIN apaga o bloqueio daquela pessoa em todos os aparelhos.
- **Destravar com um toque:** Administração › Usuários mostra "PIN travado" e o botão **Destravar o PIN** (antes só salvando o usuário de novo, que continua destravando).
- Sempre existe um administrador que consegue entrar: o admin no aparelho dele não é atingido pelos erros de fora.
- **Limites:** cada pessoa ganha no máximo 10 códigos de aparelho novos em 24 h; a limpeza diária apaga aparelho que não aparece há 180 dias e tentativas de PIN vencidas há mais de 2 dias; remover um usuário apaga os aparelhos em que ele entrou por último.
- **Tela antiga:** até 31/12/2026, o aparelho com a tela de antes desta mudança (que não manda o código) ainda recebe a lista de nomes, para não ficar preso na tela de entrar. **Ordem de publicação:** primeiro a tela (Vercel), depois a função; a tela nova funciona com o servidor antigo. A tela agora também se atualiza sozinha quando o app abre já logado.

## Alternativas
- Esconder só a lista e manter o bloqueio por usuário: quem soubesse um nome ainda trancava a pessoa.
- Bloqueio só por aparelho (sem contar por usuário): quem ataca troca de "aparelho" a cada tentativa e ganha tentativas sem fim.
- Login com senha forte ou conta Google: pesado para celular compartilhado na expedição.

## Consequências
- Celular ou computador novo (ou navegador com os dados apagados) pede o nome uma vez.
- A tabela `tentativas` antiga deixa de ser usada (não foi apagada).
- O aviso ao admin quando alguém é bloqueado é só a marca "PIN travado" em Usuários; não há notificação.
