/**
 * Smart Shield · Ponte entre o WMS e a planilha das MÁQUINAS
 *
 * É a mesma ideia do script da planilha PEDIDOS (legado/planilha-pedidos), com duas diferenças:
 *  - a FASE fica na COLUNA E (não importa o nome do cabeçalho dela);
 *  - a aba se chama MÁQUINAS (maiúsculas e acento não importam). Se não achar, NÃO mexe em nada e diz quais abas existem.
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
  ABA: 'MÁQUINAS',              // nome da aba (maiúsculas, acento e espaços nas pontas não importam)
  COL_NOME: 'NOME',             // cabeçalho (linha 1) da coluna do cliente
  COL_FASE_LETRA: 'E',          // a FASE fica na coluna E
  COL_BRINDES: 'BRINDES',       // opcional
  COL_ENVIO: 'FORMA DE ENVIO',  // opcional
  COL_DATA_PRONTO: 'data pedido pronto', // opcional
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
    if (p.action === 'ping') return json_({ ok: true, aba: tabela_().aba.getName(), versao: 2 });
    if (!p.nome) return json_({ ok: false, erro: 'Falta o nome do cliente.' });
    if (p.action === 'lookup') return json_(lookup_(p.nome));
    if (p.action === 'done') return json_(done_(p.nome));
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
    const b = t.iBrindes >= 0 ? String(r[t.iBrindes] || '').trim() : '';
    const envio = t.iEnvio >= 0 ? String(r[t.iEnvio] || '').trim() : '';
    linhas.push({ linha: i + 2, nome: String(r[t.iNome]), brindes: semBrinde_(b) ? '' : b, envio: envio });
  });
  return { ok: true, linhas };
}

function done_(nome) {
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
      feitas.push(lin);
    });
    return { ok: true, atualizadas: feitas };
  } finally {
    lock.releaseLock();
  }
}

function tabela_() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const abas = planilha.getSheets(), aba = abas.filter(a => norm_(a.getName()) === norm_(CONFIG.ABA))[0];
  if (!aba) throw new Error('Aba "' + CONFIG.ABA + '" não encontrada. Abas da planilha: ' + abas.map(a => a.getName()).join(', ') + '. Ajuste ABA no começo do script.');
  const v = aba.getDataRange().getValues();
  const cab = v[0].map(h => String(h).trim().toUpperCase());
  const col = n => cab.indexOf(n.toUpperCase());
  const iFase = letra_(CONFIG.COL_FASE_LETRA);
  const t = { aba, dados: v.slice(1), iNome: col(CONFIG.COL_NOME), iFase: iFase,
              iBrindes: col(CONFIG.COL_BRINDES), iEnvio: col(CONFIG.COL_ENVIO), iData: col(CONFIG.COL_DATA_PRONTO) };
  if (t.iNome < 0) throw new Error('Coluna "' + CONFIG.COL_NOME + '" não encontrada na linha 1 da aba "' + aba.getName() + '".');
  if (iFase >= v[0].length) throw new Error('A aba "' + aba.getName() + '" não tem a coluna ' + CONFIG.COL_FASE_LETRA + '.');
  return t;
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
  tabela_(); // confere se a aba e as colunas existem
  Logger.log('TOKEN do WMS: ' + token);
}
