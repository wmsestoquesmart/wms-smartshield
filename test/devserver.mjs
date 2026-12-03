// Servidor local para testar a tela: serve web/ e responde a API com Postgres local + Bling simulado
import http from 'node:http'; import fs from 'node:fs'; import postgres from 'postgres';
import { criarWms, tratar } from '../supabase/functions/wms/core.js'; import { colar } from '../scripts/colar.mjs'; import { fakeFetch } from './fakebling.mjs';
const base = `postgres://postgres@localhost:${process.env.WMS_PG_PORTA || 5433}/`;
const a = postgres(base + 'postgres', { onnotice() {} }); await a.unsafe('drop database if exists wms_ui'); await a.unsafe('create database wms_ui'); await a.end();
const sql = postgres(base + 'wms_ui', { max: 6, onnotice() {} });
await sql.unsafe(fs.readFileSync(new URL('../sql/schema.sql', import.meta.url), 'utf8'));
const db = { q: (t, p = []) => sql.unsafe(t, p), tx: fn => sql.begin(t => fn((tt, p = []) => t.unsafe(tt, p))) };
const PORT = 8787, ORIGIN = 'http://localhost:' + PORT;
const wms = criarWms({ db, fetch: fakeFetch, sleep: async () => {}, urlFuncao: ORIGIN + '/api', loteMs: 1 });
const tipos = { html: 'text/html; charset=utf-8', png: 'image/png', webmanifest: 'application/manifest+json' };
http.createServer(async (req, res) => {
  if (req.url.startsWith('/api')) {
    const body = await new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => r(d)); });
    const out = await tratar(wms, new Request(ORIGIN + req.url, { method: req.method, body: req.method === 'POST' ? body : undefined }));
    res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(Buffer.from(await out.arrayBuffer())); return;
  }
  const f = new URL(req.url, ORIGIN).pathname.replace(/^\/$/, '/index.html');
  try {
    // a tela vem do modelo (web/index.template.html); ícones e manifesto da raiz do repositório
    let c = fs.readFileSync(new URL(f === '/index.html' ? '../web/index.template.html' : '..' + f, import.meta.url));
    if (f.endsWith('.html')) c = colar(c.toString(), ORIGIN + '/api');
    res.writeHead(200, { 'Content-Type': tipos[f.split('.').pop()] || 'application/octet-stream' }); res.end(c);
  } catch { res.writeHead(404); res.end(); }
}).listen(PORT, () => console.log('pronto ' + ORIGIN));
