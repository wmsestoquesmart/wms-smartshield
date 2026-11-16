#!/usr/bin/env bash
# Gera os dois arquivos publicados a partir do código-fonte:
#   supabase/functions/wms/index.ts  (Edge Function = core.js + wrapper.ts)
#   index.html                       (tela = web/index.template.html com a URL do servidor)
set -e
cd "$(dirname "$0")/.."
API_URL="${API_URL:-https://xxfingldqplbralrrvtt.supabase.co/functions/v1/wms?forceFunctionRegion=us-east-1}"
F=supabase/functions/wms
{ echo '// @ts-nocheck'; echo '// WMS Smart Shield · Edge Function "wms" (gerado de server/core.js + server/wrapper.ts)'; cat $F/core.js; cat $F/wrapper.ts; } > $F/index.ts
sed "s#__API_URL__#${API_URL}#" web/index.template.html > index.html
echo "ok: $F/index.ts e index.html gerados"
