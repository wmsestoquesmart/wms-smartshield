// Monta as imagens que o @capacitor/assets usa para o ícone e a abertura do app (a partir do icon-512.png da tela).
// O icon-512 tem o escudo no meio de um fundo escuro com bastante margem: recorta só o escudo e amplia.
// No ícone adaptável o Android mostra só o círculo central (~61%): o escudo ocupa ~46% da altura (~75% do círculo).
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
const FUNDO = '#0f0f0f', LOGO = process.env.LOGO || '../icon-512.png', SAIDA = process.env.SAIDA || 'assets';
mkdirSync(SAIDA, { recursive: true });
const escudo = await sharp(LOGO).trim({ threshold: 40 }).png().toBuffer(); // tira o fundo escuro em volta do escudo
const liso = n => sharp({ create: { width: n, height: n, channels: 4, background: FUNDO } });
const nada = n => sharp({ create: { width: n, height: n, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
const logo = (n, frac) => sharp(escudo).resize(Math.round(n * frac), Math.round(n * frac), { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
await liso(1024).png().toFile(`${SAIDA}/icon-background.png`);
await nada(1024).composite([{ input: await logo(1024, 0.46), gravity: 'center' }]).png().toFile(`${SAIDA}/icon-foreground.png`);
await liso(1024).composite([{ input: await logo(1024, 0.72), gravity: 'center' }]).png().toFile(`${SAIDA}/icon-only.png`);
for (const f of ['splash', 'splash-dark']) await liso(2732).composite([{ input: await logo(2732, 0.3), gravity: 'center' }]).png().toFile(`${SAIDA}/${f}.png`);
console.log('imagens do ícone prontas');
// Ícone da notificação (barra do Android): tem de ser uma silhueta BRANCA em fundo transparente; o Android pinta da
// cor do app. Sem ele, a notificação mostra um quadrado. Pega só o laranja do escudo (sem o fundo escuro).
{
  const { data, info } = await sharp(LOGO).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const laranja = r > 120 && r - b > 70; // traço do escudo (laranja); o fundo escuro fica transparente
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255; px[i * 4 + 3] = laranja ? Math.min(255, (r - b) * 2) : 0;
  }
  const silhueta = await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  const recorte = await sharp(silhueta).trim({ background: { r: 255, g: 255, b: 255, alpha: 0 }, threshold: 10 }).png().toBuffer();
  const RES = process.env.RES || 'android/app/src/main/res';
  for (const [d, n] of [['mdpi', 24], ['hdpi', 36], ['xhdpi', 48], ['xxhdpi', 72], ['xxxhdpi', 96]]) {
    mkdirSync(`${RES}/drawable-${d}`, { recursive: true });
    const m = Math.round(n * 0.08); // margem pequena: o Android já encolhe o ícone
    await sharp(recorte).resize(n - 2 * m, n - 2 * m, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .extend({ top: m, bottom: m, left: m, right: m, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(`${RES}/drawable-${d}/ic_stat_wms.png`);
  }
  mkdirSync(`${RES}/values`, { recursive: true });
  writeFileSync(`${RES}/values/wms_notificacao.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="wms_notificacao">#FF4E00</color>\n</resources>\n');
  console.log('ícone da notificação pronto');
}

