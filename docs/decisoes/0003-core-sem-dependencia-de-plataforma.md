# 0003: Toda a lógica num `core.js` sem Deno nem Node

## Situação
Aceita

## Data
2026-11-16

## Contexto
A função roda em Deno no Supabase, mas os testes precisam rodar aqui, com um Postgres de verdade e um Bling simulado, sem publicar nada.

## Decisão
`supabase/functions/wms/core.js` tem toda a lógica e recebe de fora o banco (`q`, `tx`), o `fetch` e a URL da função. Só `wrapper.ts` (Deno, `npm:postgres`) e `test/devserver.mjs` (Node) conhecem a plataforma. O `scripts/build.sh` junta core + wrapper num arquivo único, `index.ts`, e é esse que se publica.

## Alternativas
- Testar só publicando: descartada, é lento e arriscado com o estoque oficial.
- Separar em vários módulos Deno: o editor do painel do Supabase aceita colar um arquivo só, e um arquivo gerado facilita publicar sem o CLI.

## Consequências
- `index.ts` e `index.html` são gerados: nunca editar à mão.
- Os testes (`test/server.test.mjs`) rodam o mesmo código que vai para produção.
- `core.js` ficou grande (cerca de 2.000 linhas).
