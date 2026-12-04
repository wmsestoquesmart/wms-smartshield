// Som do aviso de horário de coleta (04/12/2026, decisão 0025): três rajadas de bipes agudos alternados (si e mi), uns 2,3 s.
// Bem diferente dos bipes da leitura e do aviso de pedido novo, para ninguém confundir.
// O quiosque.mjs grava este som em res/raw/coleta.wav no build do APK (sem arquivo de som no repositório), e o app cria o canal
// de notificação "coleta" com ele. A tela toca o mesmo desenho pelo Web Audio (SONS.coleta em web/index.template.html).
// Uso avulso (para ouvir no PC): node som-coleta.mjs coleta.wav
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// [frequência Hz, começa em s, dura s, volume 0–1]
export const NOTAS_COLETA = (() => {
  const r = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) r.push([i % 2 ? 1319 : 988, k * 0.85 + i * 0.15, 0.12, 0.95]);
  return r;
})();

// WAV PCM 16 bits, mono
export function wavColeta(taxa = 22050) {
  const fim = Math.max(...NOTAS_COLETA.map(([, ini, dur]) => ini + dur)) + 0.05, n = Math.ceil(fim * taxa), pcm = new Float32Array(n);
  const rampa = Math.max(1, Math.floor(0.006 * taxa)); // 6 ms de entrada e saída: sem estalo
  for (const [f, ini, dur, vol] of NOTAS_COLETA) {
    const a = Math.floor(ini * taxa), b = Math.min(n, Math.floor((ini + dur) * taxa));
    for (let i = a; i < b; i++) {
      const t = (i - a) / taxa, env = Math.min(1, (i - a) / rampa, (b - i) / rampa), x = 2 * Math.PI * f * t;
      // quadrada suavizada (fundamental + 3ª e 5ª harmônicas): passa pelo barulho do depósito sem ficar estridente
      pcm[i] += (Math.sin(x) + Math.sin(3 * x) / 3 + Math.sin(5 * x) / 5) * vol * env;
    }
  }
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(taxa, 24); buf.writeUInt32LE(taxa * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), 44 + i * 2);
  return buf;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const saida = process.argv[2] || 'coleta.wav';
  writeFileSync(saida, wavColeta());
  console.log('som da coleta gravado em ' + saida);
}
