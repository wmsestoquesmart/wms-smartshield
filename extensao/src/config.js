import DEFAULT_CATALOG from './catalog.json';

// Medidas internas em mm, na ordem [comprimento, largura, altura]. Altura = eixo vertical.
export const DEFAULT_BOXES = [
  { id: '11', dims: [205, 150, 70], ordem: 1 },
  { id: '22', dims: [260, 190, 90], ordem: 2 },
  { id: '33', dims: [355, 150, 190], ordem: 4 },
  { id: '44', dims: [335, 210, 60], ordem: 3 },
  { id: '55', dims: [372, 262, 255], ordem: 5 },
];

export { DEFAULT_CATALOG };

// Na nota fiscal o Bling lista os filmes (componentes), não a caixa de película (kit).
// filme -> { kit, per: quantos filmes vão em 1 kit }. O Checkout ensina novos pares sozinho.
export const DEFAULT_STRUCTURE = {
  'FPRCEL-HD': { kit: 'CXCELHD50', per: 50 },
  'FPRCEL-MATTE': { kit: 'CXCELFOSCO50', per: 50 },
  'FPRCEL-VIRGEM': { kit: 'CXCEL-BCO50', per: 50 },
  'FPRCEL-BLUE': { kit: 'FPRCEL-BLUE050', per: 50 },
  'FPRCEL-BASICHD': { kit: 'BASIC-HD', per: 50 },
  'FPRCEL-BASICFOSCO': { kit: 'BASIC-FOSCO', per: 50 },
  'FPRCEL-NEOHD': { kit: 'CXCEL-NEOHD50', per: 50 },
  'FPRCEL-NEOFOSCO': { kit: 'CXCEL-NEOFOSCO50', per: 50 },
  'FPRCELL-COREIA': { kit: 'CXCEL-COREATRANSP', per: 50 },
  'FPRCEL-STICKERS-AURORA': { kit: 'CX-STICKERS-AURORA50', per: 50 },
  'FPRCEL-CROMA': { kit: 'CXCELL-CROMA', per: 50 },
  'FPRCEL-STICKERS-HOLOG': { kit: 'FPRCEL-STICKERS-GONDEN30', per: 30 },
  'FPRCEL-EPUPRIVHD': { kit: 'CXCEL-EPUPRIVLISA25', per: 25 },
  'FPRCEL-EPUPRIVFOSCO': { kit: 'CXCEL-EPUPRIVFOSCA25', per: 25 },
  'FPRCEL-JAPON': { kit: 'CXCEL-JAPOPRIV25', per: 25 },
  'FPRCEL-JAPON-HD': { kit: 'CXCEL-JAPOHD5', per: 25 },
  'FPRCEL-UVHD': { kit: 'CXCELUVHD25', per: 25 },
  'FPRCEL-UVFOSCO': { kit: 'CXCELUV-FOSCO25', per: 25 },
  'FPRCEL-UVPRIVFOSCO': { kit: 'CXCELUV-PRIVFOSCO25', per: 25 },
  'FPRCEL-UVPRIVHD': { kit: 'CXCELUV-PRIVHD25', per: 25 },
  'FPRTAB-HD': { kit: 'CXTABHD25', per: 25 },
  'FPRTAB-MATTE': { kit: 'CXTABFOSCO25', per: 25 },
  'FPRTAB-MACFOSCO': { kit: 'CXTAB-MCFOSCO', per: 25 },
};

const hasStorage = () => typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

export async function loadConfig() {
  let data = {};
  if (hasStorage()) data = await chrome.storage.local.get(['catalog', 'boxesV2', 'structure']);
  return {
    structure: { ...DEFAULT_STRUCTURE, ...(data.structure || {}) },
    catalog: Array.isArray(data.catalog) && data.catalog.length ? data.catalog : DEFAULT_CATALOG,
    boxes: Array.isArray(data.boxesV2) && data.boxesV2.length ? data.boxesV2 : DEFAULT_BOXES,
  };
}

export async function saveConfig(patch) {
  if (hasStorage()) await chrome.storage.local.set(patch);
}

export const normSku = s => String(s || '').replace(/\s+/g, '').toUpperCase();

// "1.234,50" -> 1234.5
export const parseBR = s => {
  s = String(s || '').trim();
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
};

// Produto com exatamente uma medida zerada = cilindro (ex.: frasco).
// Menor medida = diâmetro, maior = altura. Para encaixar, vira a caixa que envolve o cilindro.
export function toPackDims(dims) {
  const d = dims.map(Number);
  const zeros = d.filter(v => !(v > 0)).length;
  if (zeros === 1) {
    const nz = d.filter(v => v > 0);
    const diam = Math.min(...nz), h = Math.max(...nz);
    return { dims: [diam, diam, h], shape: 'cyl' };
  }
  if (zeros === 0) return { dims: d, shape: 'box' };
  return null; // medida incompleta
}
