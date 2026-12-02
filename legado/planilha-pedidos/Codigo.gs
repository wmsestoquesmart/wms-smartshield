/**
 * Smart Shield · Ponte entre a extensão do Bling e a planilha PEDIDOS
 *
 * O que faz:
 *  - lookup: procura o cliente (coluna NOME) só nas linhas com FASE = EXPEDIÇÃO
 *            e devolve o que estiver nas colunas BRINDES e FORMA DE ENVIO.
 *  - done:   muda a FASE dessas linhas para PEDIDO PRONTO e grava a data
 *            na coluna "data pedido pronto" (se ela existir).
 *
 * Não apaga nada, não mexe em outras colunas nem em linhas fora de EXPEDIÇÃO.
 */

const CONFIG = {
  ABA: 'PEDIDOS',
  COL_NOME: 'NOME',
  COL_FASE: 'FASE',
  COL_BRINDES: 'BRINDES',
  COL_ENVIO: 'FORMA DE ENVIO',
  COL_DATA_PRONTO: 'data pedido pronto',
  // coluna do número da nota (o WMS manda ao concluir): o primeiro destes títulos que existir na linha 1. Só grava se a célula estiver vazia.
  COL_NF: ['NF', 'NF-E', 'NFE', 'NOTA', 'NOTA FISCAL', 'Nº NF', 'N NF', 'NUMERO NF', 'NÚMERO NF'],
  FASE_BUSCA: 'EXPEDIÇÃO',
  FASE_PRONTO: 'PEDIDO PRONTO',
  // textos na coluna BRINDES que significam "não tem brinde"
  SEM_BRINDE: ['', '-', 'SEM BRINDE', 'SEM BRINDES', 'NAO', 'NÃO', 'NENHUM'],
};

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!token) return json_({ ok: false, erro: 'Script sem TOKEN. Rode a função "configurar" uma vez.' });
    if (p.token !== token) return json_({ ok: false, erro: 'Token inválido.' });
    if (p.action === 'ping') return json_({ ok: true, aba: CONFIG.ABA, versao: 2 });
    if (!p.nome) return json_({ ok: false, erro: 'Falta o nome do cliente.' });
    if (p.action === 'lookup') return json_(lookup_(p.nome));
    if (p.action === 'done') return json_(done_(p.nome, p.nf));
    return json_({ ok: false, erro: 'Ação desconhecida.' });
  } catch (err) {
    return json_({ ok: false, erro: String(err) });
  }
}

function lookup_(nome) {
  const t = tabela_();
  const alvo = norm_(nome);
  const linhas = [];
  t.dados.forEach((r, i) => {
    if (String(r[t.iFase]).trim().toUpperCase() !== CONFIG.FASE_BUSCA) return;
    if (!bate_(r[t.iNome], alvo)) return;
    const b = String(r[t.iBrindes] || '').trim();
    const envio = t.iEnvio >= 0 ? String(r[t.iEnvio] || '').trim() : '';
    linhas.push({ linha: i + 2, nome: String(r[t.iNome]), brindes: semBrinde_(b) ? '' : b, envio: envio });
  });
  return { ok: true, linhas };
}

function done_(nome, nf) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const t = tabela_();
    const alvo = norm_(nome);
    const feitas = [];
    t.dados.forEach((r, i) => {
      if (String(r[t.iFase]).trim().toUpperCase() !== CONFIG.FASE_BUSCA) return;
      if (!bate_(r[t.iNome], alvo)) return;
      const lin = i + 2;
      t.aba.getRange(lin, t.iFase + 1).setValue(CONFIG.FASE_PRONTO);
      if (t.iData >= 0) t.aba.getRange(lin, t.iData + 1).setValue(new Date());
      // número da nota: só na célula vazia (não apaga o que alguém digitou)
      if (nf && t.iNf >= 0 && String(r[t.iNf] || '').trim() === '') t.aba.getRange(lin, t.iNf + 1).setValue(String(nf));
      feitas.push(lin);
    });
    return { ok: true, atualizadas: feitas };
  } finally {
    lock.releaseLock();
  }
}

function tabela_() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.ABA);
  if (!aba) throw new Error('Aba "' + CONFIG.ABA + '" não encontrada.');
  const v = aba.getDataRange().getValues();
  const cab = v[0].map(h => String(h).trim().toUpperCase());
  const col = n => cab.indexOf(n.toUpperCase());
  const cabN = v[0].map(h => norm_(h)); // títulos sem acento e pontuação, para achar a coluna da nota
  const t = { aba, dados: v.slice(1), iNome: col(CONFIG.COL_NOME), iFase: col(CONFIG.COL_FASE),
              iBrindes: col(CONFIG.COL_BRINDES), iEnvio: col(CONFIG.COL_ENVIO), iData: col(CONFIG.COL_DATA_PRONTO),
              iNf: CONFIG.COL_NF.map(x => cabN.indexOf(norm_(x))).filter(i => i >= 0)[0] ?? -1 };
  if (t.iNome < 0 || t.iFase < 0 || t.iBrindes < 0) throw new Error('Colunas NOME, FASE ou BRINDES não encontradas na linha 1.');
  return t;
}

// Maiúsculas, sem acento, sem pontuação, espaços únicos
function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
// Igual, ou a planilha tem o nome do Bling + traço + complemento, com ou sem espaço e com qualquer traço
// (- – —): "RMX ACESSORIOS LTDA - RONALDO", "RMX ACESSORIOS LTDA -RONALDO", "RMX ACESSORIOS LTDA–RONALDO".
// Testa o nome até cada traço, então nome com hífen no meio ("AUTO-PECAS LTDA - JOAO") também bate.
function bate_(nomePlanilha, doBlingNorm) {
  if (!doBlingNorm) return false;
  const p = String(nomePlanilha || '');
  if (norm_(p) === doBlingNorm) return true;
  const re = /[-‐‑‒–—―]/g; let m;
  while ((m = re.exec(p))) { if (norm_(p.slice(0, m.index)) === doBlingNorm) return true; }
  return false;
}
function semBrinde_(b) {
  const n = norm_(b);
  return CONFIG.SEM_BRINDE.some(x => norm_(x) === n);
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Rode UMA vez pelo editor (botão Executar). Gera a senha que a extensão usa. */
function configurar() {
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('TOKEN');
  if (!token) { token = Utilities.getUuid().replace(/-/g, ''); props.setProperty('TOKEN', token); }
  tabela_(); // confere se a aba e as colunas existem
  Logger.log('TOKEN da extensão: ' + token);
}
