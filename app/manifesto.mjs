// Põe no AndroidManifest o ícone e a cor das notificações (Firebase): a silhueta branca do escudo (ic_stat_wms,
// gerada pelo icones.mjs) em vez do quadrado que o Android mostra quando o app não tem ícone de notificação.
// Uso: node manifesto.mjs android/app/src/main/AndroidManifest.xml
import { readFileSync, writeFileSync } from 'node:fs';
const f = process.argv[2];
let s = readFileSync(f, 'utf8');
if (!s.includes('default_notification_icon')) {
  s = s.replace('</application>', [
    '    <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_wms" />',
    '        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@color/wms_notificacao" />',
    '    </application>'].join('\n'));
  writeFileSync(f, s);
}
if (!s.includes('default_notification_icon')) { console.error('não achei </application> no manifesto'); process.exit(1); }
console.log('ícone da notificação no manifesto');
