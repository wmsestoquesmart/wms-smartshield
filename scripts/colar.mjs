// Monta a tela: troca a URL do servidor e cola o cálculo de caixa e o cadastro de medidas da extensão.
// Uso: node scripts/colar.mjs web/index.template.html URL  (o servidor local de teste usa a mesma função)
import fs from 'node:fs';
export function colar(html, url) {
  const raiz = new URL('../', import.meta.url);
  const packer = fs.readFileSync(new URL('extensao/src/packer.js', raiz), 'utf8');
  const catalogo = JSON.stringify(JSON.parse(fs.readFileSync(new URL('extensao/src/catalog.json', raiz), 'utf8')));
  // visual 3D da caixa (o mesmo da extensão): tira os imports e os 'export'; THREE e OrbitControls chegam como variáveis
  // filme avulso -> caixa de película (a mesma tabela da extensão: DEFAULT_STRUCTURE em config.js)
  const cfgExt = fs.readFileSync(new URL('extensao/src/config.js', raiz), 'utf8');
  const estrutura = (cfgExt.match(/DEFAULT_STRUCTURE\s*=\s*(\{[\s\S]*?\n\});/) || [, '{}'])[1];
  const viewer = fs.readFileSync(new URL('extensao/src/viewer.js', raiz), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
  // versão da tela (Configurações › Versão): data e hora em que a tela foi gerada, no horário de Brasília
  const versao = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  return html.split('__VERSAO_TELA__').join(versao).replace('__API_URL__', url).replace('/*__PACKER__*/', () => packer).replace('/*__CATALOGO__*/[]', () => catalogo).replace('/*__VIEWER__*/', () => viewer).replace('/*__ESTRUTURA__*/{}', () => estrutura);
}
if (process.argv[1] && process.argv[1].endsWith('colar.mjs')) process.stdout.write(colar(fs.readFileSync(process.argv[2], 'utf8'), process.argv[3]));
