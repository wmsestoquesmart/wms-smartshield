# 0003: Toda a lógica num `core.js` sem Deno nem Node

## Situação
Aceita

## Data
2026-11-16

## Contexto
A função roda em Deno no Supabase, mas os testes precisam rodar localmente, com um Postgres de verdade e um Bling simulado, sem publicar nada.

## Decisão
`supabase/functions/wms/core.js` contém toda a lógica e recebe de fora o banco (`q`, `tx`), o `fetch` e a URL da função. `wrapper.ts` (Deno, `npm:postgres`) e `test/devserver.mjs` (Node) são as únicas partes que conhecem a plataforma. `scripts/build.sh` junta core + wrapper num arquivo único, `index.ts`, que é o que se publica.

## Alternativas
- **Testar só publicando:** descartada; lento e arriscado com o estoque oficial.
- **Separar em vários módulos Deno:** o editor do painel do Supabase aceita colar um arquivo só; um arquivo gerado facilita publicar sem o CLI.

## Consequências
- `index.ts` e `index.html` são gerados: nunca editar à mão.
- Os testes (`test/server.test.mjs`) exercitam o mesmo código que vai para produção.
- `core.js` é um arquivo grande (cerca de 2.000 linhas).
