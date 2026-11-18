// Monta as imagens que o @capacitor/assets usa para o ícone e a abertura do app (a partir do icon-512.png da tela).
// O icon-512 tem o escudo no meio de um fundo escuro com bastante margem: recorta só o escudo e amplia.
// No ícone adaptável o Android mostra só o círculo central (~61%): o escudo ocupa ~46% da altura (~75% do círculo).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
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
