// Monta as imagens que o @capacitor/assets usa para o ícone e a abertura do app (a partir do icon-512.png da tela).
// O ícone adaptável do Android corta as bordas: o logo vai menor, centralizado, sobre fundo liso.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const FUNDO = '#0f0f0f', LOGO = '../icon-512.png';
mkdirSync('assets', { recursive: true });
const liso = n => sharp({ create: { width: n, height: n, channels: 4, background: FUNDO } });
const logo = n => sharp(LOGO).resize(n, n, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
await liso(1024).png().toFile('assets/icon-background.png');
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: await logo(600), gravity: 'center' }]).png().toFile('assets/icon-foreground.png');
await liso(1024).composite([{ input: await logo(1024), gravity: 'center' }]).png().toFile('assets/icon-only.png');
for (const f of ['splash', 'splash-dark']) await liso(2732).composite([{ input: await logo(640), gravity: 'center' }]).png().toFile(`assets/${f}.png`);
console.log('imagens do ícone prontas');
