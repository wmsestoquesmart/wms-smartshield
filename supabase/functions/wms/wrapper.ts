
// ===================================================================== Supabase Edge Function
// Conecta direto no Postgres do projeto (variável SUPABASE_DB_URL, criada pelo próprio Supabase).
import postgres from 'npm:postgres@3.4.5';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 5, prepare: false, idle_timeout: 20 });
const db = {
  q: (texto: string, params: unknown[] = []) => sql.unsafe(texto, params as never[]),
  tx: <T>(fn: (q: (t: string, p?: unknown[]) => Promise<any>) => Promise<T>) =>
    sql.begin(t => fn((texto: string, params: unknown[] = []) => t.unsafe(texto, params as never[]))) as Promise<T>,
};
const wms = criarWms({ db, fetch, urlFuncao: Deno.env.get('SUPABASE_URL') + '/functions/v1/wms' });
Deno.serve(req => tratar(wms, req));
