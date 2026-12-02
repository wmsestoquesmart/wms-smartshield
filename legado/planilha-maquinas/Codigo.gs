/**
 * Smart Shield · Ponte entre o WMS e a planilha das MÁQUINAS
 *
 * É a mesma ideia do script da planilha PEDIDOS (legado/planilha-pedidos), com duas diferenças:
 *  - a FASE fica na COLUNA E (não importa o nome do cabeçalho dela);
 *  - as abas são as de lote ("ENVIO LOTE 01/2026", "ENVIO LOTE 02/2026"…): procura o cliente em todas elas.
 *    Se não houver nenhuma, NÃO mexe em nada e diz quais abas existem.
 *
 * O que faz:
 *  - done:   procura o cliente (coluna NOME) só nas linhas com FASE = EXPEDIÇÃO e muda a FASE
 *            dessas linhas para PEDIDO PRONTO. Grava a data na coluna "data pedido pronto" (se ela existir).
 *  - lookup: procura o cliente nas linhas em EXPEDIÇÃO e devolve BRINDES e FORMA DE ENVIO (se as colunas existirem).
 *  - ping:   confere que o script está de pé.
 *
 * O WMS só chama "done", depois de imprimir as etiquetas do pedido da máquina.
 * Não apaga nada, não mexe em outras colunas nem em linhas fora de EXPEDIÇÃO.
 *
 * COMO INSTALAR (uma vez):
 *  1. Abra a planilha das máquinas › Extensões › Apps Script. Apague o que tiver e cole este arquivo.
 *  2. Confira a lista CONFIG abaixo (nome da aba, nome da coluna do cliente).
 *  3. Escolha a função "configurar" e clique em Executar. Autorize. Veja o TOKEN em Execução › Registro.
 *  4. Implantar › Nova implantação › App da Web › Executar como: eu · Quem tem acesso: Qualquer pessoa. Copie a URL.
 *  5. No WMS: tela Separação › engrenagem "Ajustes" no título › Pedidos e bancada › bloco "Conferência na bancada" › "Ligar a planilha das máquinas": cole a URL e o TOKEN e toque em "Salvar conferência".
 */

const CONFIG = {
  ABA_COMECA: 'ENVIO LOTE',     // usa as abas cujo nome começa assim (ENVIO LOTE 01/2026, ENVIO LOTE 02/2026…); maiúsculas e acento não importam
  COL_NOME: 'NOME',             // cabeçalho (linha 1) da coluna do cliente
  COL_FASE_LETRA: 'E',          // a FASE fica na coluna E
  COL_BRINDES: 'BRINDES',       // opcional
  COL_ENVIO: 'FORMA DE ENVIO',  // opcional
  COL_DATA_PRONTO: 'data pedido pronto', // opcional
  // coluna do número da nota (o WMS manda ao concluir): o primeiro destes títulos que existir na linha 1. Só grava se a célula estiver vazia.
  COL_NF: ['NF', 'NF-E', 'NFE', 'NOTA', 'NOTA FISCAL', 'Nº NF', 'N NF', 'NUMERO NF', 'NÚMERO NF'],
  FASE_BUSCA: 'EXPEDIÇÃO',
  FASE_PRONTO: 'PEDIDO PRONTO',
  SEM_BRINDE: ['', '-', 'SEM BRINDE', 'SEM BRINDES', 'NAO', 'NÃO', 'NENHUM'],
};

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!token) return json_({ ok: false, erro: 'Script sem TOKEN. Rode a função "configurar" uma vez.' });
    if (p.token !== token) return json_({ ok: false, erro: 'Token inválido.' });
    if (p.action === 'ping') return json_({ ok: true, abas: tabelas_().map(t => t.aba.getName()), versao: 3 });
    if (!p.nome) return json_({ ok: false, erro: 'Falta o nome do cliente.' });
    if (p.action === 'lookup') return json_(lookup_(p.nome));
    if (p.action === 'done') return json_(done_(p.nome, p.nf));
    return json_({ ok: false, erro: 'Ação desconhecida.' });
  } catch (err) {
    return json_({ ok: false, erro: String(err) });
  }
}

function lookup_(nome) {
  const alvo = norm_(nome);
  const linhas = [];
  tabelas_().forEach(t => t.dados.forEach((r, i) => {
    if (String(r[t.iFase]).trim().toUpperCase() !== CONFIG.FASE_BUSCA) return;
    if (!bate_(r[t.iNome], alvo)) return;
    const b = t.iBrindes >= 0 ? String(r[t.iBrindes] || '').trim() : '';
    const envio = t.iEnvio >= 0 ? String(r[t.iEnvio] || '').trim() : '';
    linhas.push({ aba: t.aba.getName(), linha: i + t.h + 2, nome: String(r[t.iNome]), brindes: semBrinde_(b) ? '' : b, envio: envio });
  }));
  return { ok: true, linhas };
}

function done_(nome, nf) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const alvo = norm_(nome);
    const feitas = [];
    tabelas_().forEach(t => t.dados.forEach((r, i) => {
      if (String(r[t.iFase]).trim().toUpperCase() !== CONFIG.FASE_BUSCA) return;
      if (!bate_(r[t.iNome], alvo)) return;
      const lin = i + t.h + 2;
      t.aba.getRange(lin, t.iFase + 1).setValue(CONFIG.FASE_PRONTO);
      if (t.iData >= 0) t.aba.getRange(lin, t.iData + 1).setValue(new Date());
      // número da nota: só na célula vazia (não apaga o que alguém digitou)
      if (nf && t.iNf >= 0 && String(r[t.iNf] || '').trim() === '') t.aba.getRange(lin, t.iNf + 1).setValue(String(nf));
      feitas.push(t.aba.getName() + '!' + lin);
    }));
    return { ok: true, atualizadas: feitas };
  } finally {
    lock.releaseLock();
  }
}

function tabelas_() {
  const abas = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  const lotes = abas.filter(a => norm_(a.getName()).indexOf(norm_(CONFIG.ABA_COMECA)) === 0);
  if (!lotes.length) throw new Error('Nenhuma aba começa com "' + CONFIG.ABA_COMECA + '". Abas da planilha: ' + abas.map(a => a.getName()).join(', ') + '. Ajuste ABA_COMECA no começo do script.');
  // aba de lote sem a coluna do cliente (resumo, cópia, rascunho) é pulada; só dá erro se nenhuma servir
  const boas = [], erros = [];
  lotes.forEach(a => { try { boas.push(tabela_(a)); } catch (e) { erros.push(String(e.message || e)); } });
  if (!boas.length) throw new Error(erros.join(' · '));
  return boas;
}

function tabela_(aba) {
  const todas = aba.getDataRange().getValues();
  // o cabeçalho é a primeira linha (entre as 10 primeiras) que tem a coluna do cliente (NOME, CLIENTE ou NOME DO CLIENTE)
  const nomes = [CONFIG.COL_NOME, 'CLIENTE', 'NOME DO CLIENTE', 'NOME CLIENTE', 'RAZAO SOCIAL'].map(norm_);
  let h = -1, iNome = -1;
  for (let k = 0; k < Math.min(10, todas.length) && h < 0; k++) {
    const linha = todas[k].map(norm_);
    for (const n of nomes) { const ix = linha.indexOf(n); if (ix >= 0) { h = k; iNome = ix; break; } }
  }
  if (h < 0) throw new Error('Não achei a coluna do cliente (NOME) na aba "' + aba.getName() + '". Linha 1: ' + (todas[0] || []).map(x => String(x).trim()).filter(Boolean).slice(0, 12).join(' | ') + '. Ajuste COL_NOME no começo do script.');
  const cabN = todas[h].map(norm_), col = n => cabN.indexOf(norm_(n));
  const iFase = letra_(CONFIG.COL_FASE_LETRA);
  if (iFase >= todas[h].length) throw new Error('A aba "' + aba.getName() + '" não tem a coluna ' + CONFIG.COL_FASE_LETRA + '.');
  // h + 1 linhas acima dos dados: o número da linha na planilha é i + h + 2
  return { aba, h, dados: todas.slice(h + 1), iNome, iFase, iBrindes: col(CONFIG.COL_BRINDES), iEnvio: col(CONFIG.COL_ENVIO), iData: col(CONFIG.COL_DATA_PRONTO),
           iNf: CONFIG.COL_NF.map(x => cabN.indexOf(norm_(x))).filter(i => i >= 0)[0] ?? -1 };
}

// 'E' -> 4 (posição na linha, começando do 0)
function letra_(l) {
  let n = 0;
  String(l).toUpperCase().split('').forEach(c => { n = n * 26 + (c.charCodeAt(0) - 64); });
  return n - 1;
}

// Maiúsculas, sem acento, sem pontuação, espaços únicos
function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
// Igual, ou a planilha tem o nome do Bling + traço + complemento, com ou sem espaço e com qualquer traço
// (- – —): "RMX ACESSORIOS LTDA - RONALDO", "RMX ACESSORIOS LTDA -RONALDO", "RMX ACESSORIOS LTDA–RONALDO".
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

/** Rode UMA vez pelo editor (botão Executar). Gera a senha que o WMS usa. */
function configurar() {
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('TOKEN');
  if (!token) { token = Utilities.getUuid().replace(/-/g, ''); props.setProperty('TOKEN', token); }
  Logger.log('Abas usadas: ' + tabelas_().map(t => t.aba.getName()).join(', ')); // confere se as abas e as colunas existem
  Logger.log('TOKEN do WMS: ' + token);
}
