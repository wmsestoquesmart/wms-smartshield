// Modo quiosque (celular fixo no WMS). Roda depois do "npx cap add android" e escreve o código nativo que o Capacitor não traz:
//  - AdminReceiver: permite o app virar "dono do aparelho" (device owner);
//  - Quiosque: quando o app é dono, trava o celular nele (lock task): sem barra, sem sair, volta sozinho depois de reiniciar;
//  - QuiosquePlugin: deixa a tela do WMS ver o estado e liberar/desativar (só admin vê os botões);
//  - MainActivity: registra o plugin e aplica a trava sempre que o app abre;
//  - Avisos + res/raw/coleta.wav (04/12/2026, decisão 0025): canal de notificação "coleta" com som próprio e vibração forte, criado
//    ao abrir o app (o aviso de horário de coleta chega nele; no app antigo, sem o canal, chega no canal padrão com o som comum).
// Num celular comum (que não foi ligado ao PC com "dpm set-device-owner") nada disso faz efeito: o app funciona como sempre.
// Uso: node quiosque.mjs android/app/src/main/AndroidManifest.xml android/app/src/main/java/br/com/smartshield/wms android/app/src/main/res
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { wavColeta } from './som-coleta.mjs';
const [manifesto, javaDir, resDir] = process.argv.slice(2);
mkdirSync(javaDir, { recursive: true });
mkdirSync(join(resDir, 'xml'), { recursive: true });
mkdirSync(join(resDir, 'raw'), { recursive: true });

// som do aviso de coleta (gerado aqui) e o pedido para o build não descartar o arquivo (o canal acha ele pelo nome)
writeFileSync(join(resDir, 'raw', 'coleta.wav'), wavColeta());
writeFileSync(join(resDir, 'raw', 'keep.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@raw/coleta" />
`);

writeFileSync(join(javaDir, 'Avisos.java'), `package br.com.smartshield.wms;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.Context;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;

// Canal "coleta": o aviso do horário de coleta (Firebase manda channel_id "coleta"). Importância alta (aparece por cima),
// som próprio (res/raw/coleta.wav) no volume do ALARME do celular e vibração longa. O Android não deixa mudar o som de um
// canal depois de criado: para trocar, use outro id de canal (e mude o servidor junto).
final class Avisos {
    static final String CANAL_COLETA = "coleta";

    private Avisos() {}

    static void criarCanais(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null || nm.getNotificationChannel(CANAL_COLETA) != null) return;
            NotificationChannel ch = new NotificationChannel(CANAL_COLETA, "Horário de coleta", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Alarme antes do limite da coleta de cada transportadora");
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[] { 0, 900, 250, 900, 250, 900 });
            ch.enableLights(true);
            ch.setLightColor(0xFFFF4E00);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            if (c.getResources().getIdentifier("coleta", "raw", c.getPackageName()) != 0) {
                Uri som = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + c.getPackageName() + "/raw/coleta");
                AudioAttributes aa = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                ch.setSound(som, aa);
            }
            nm.createNotificationChannel(ch);
        } catch (Exception e) {
            android.util.Log.w("WMS", "canal coleta", e);
        }
    }
}
`);

writeFileSync(join(resDir, 'xml', 'device_admin.xml'), `<?xml version="1.0" encoding="utf-8"?>
<device-admin xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-policies />
</device-admin>
`);

writeFileSync(join(javaDir, 'AdminReceiver.java'), `package br.com.smartshield.wms;

import android.app.admin.DeviceAdminReceiver;

public class AdminReceiver extends DeviceAdminReceiver {
}
`);

writeFileSync(join(javaDir, 'MainActivity.java'), `package br.com.smartshield.wms;

import android.os.Bundle;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(QuiosquePlugin.class);
        super.onCreate(savedInstanceState);
        Avisos.criarCanais(this); // canal "coleta" (som próprio) antes de chegar o primeiro aviso
    }

    @Override
    public void onResume() {
        super.onResume();
        esconderBarra();
        Quiosque.aplicar(this);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) esconderBarra();
    }

    // barra de cima do Android (hora, bateria, notificações) escondida no WMS: puxar de cima mostra por uns segundos
    private void esconderBarra() {
        try {
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsetsCompat.Type.statusBars());
        } catch (Exception e) {
            android.util.Log.w("WMS", "barra", e);
        }
    }
}
`);

writeFileSync(join(javaDir, 'Quiosque.java'), `package br.com.smartshield.wms;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

final class Quiosque {
    static final String ALIAS = "br.com.smartshield.wms.KioskHome";

    private Quiosque() {}

    static DevicePolicyManager dpm(Context c) {
        return (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE);
    }

    static ComponentName admin(Context c) {
        return new ComponentName(c, AdminReceiver.class);
    }

    static boolean dono(Context c) {
        return dpm(c).isDeviceOwnerApp(c.getPackageName());
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("quiosque", Context.MODE_PRIVATE);
    }

    static long pausaAte(Context c) {
        return prefs(c).getLong("pausaAte", 0L);
    }

    static boolean travado(Context c) {
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        return am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
    }

    // Liga a trava se o app é dono do aparelho e não está em pausa. Não faz nada em celular comum.
    static void aplicar(Activity a) {
        try {
            if (!dono(a)) return;
            DevicePolicyManager d = dpm(a);
            ComponentName adm = admin(a);
            String pkg = a.getPackageName();
            d.setLockTaskPackages(adm, new String[] { pkg });
            if (Build.VERSION.SDK_INT >= 28) {
                d.setLockTaskFeatures(adm, DevicePolicyManager.LOCK_TASK_FEATURE_HOME | DevicePolicyManager.LOCK_TASK_FEATURE_NOTIFICATIONS);
            }
            // câmera e notificação já liberadas: o aviso do Android não pode abrir fora do app, com a trava ligada
            d.setPermissionGrantState(adm, pkg, "android.permission.CAMERA", DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
            if (Build.VERSION.SDK_INT >= 33) {
                d.setPermissionGrantState(adm, pkg, "android.permission.POST_NOTIFICATIONS", DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
            }
            // o WMS vira a tela inicial: depois de reiniciar o celular, abre nele
            ComponentName alias = new ComponentName(pkg, ALIAS);
            a.getPackageManager().setComponentEnabledSetting(alias, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            IntentFilter f = new IntentFilter(Intent.ACTION_MAIN);
            f.addCategory(Intent.CATEGORY_HOME);
            f.addCategory(Intent.CATEGORY_DEFAULT);
            d.addPersistentPreferredActivity(adm, f, alias);
            if (System.currentTimeMillis() < pausaAte(a)) return;
            if (!travado(a)) a.startLockTask();
        } catch (Exception e) {
            android.util.Log.w("Quiosque", "não consegui aplicar o quiosque", e);
        }
    }

    // Solta a trava por alguns minutos (para atualizar o app pelo instalador do Android).
    static void pausar(Activity a, int minutos) {
        prefs(a).edit().putLong("pausaAte", System.currentTimeMillis() + minutos * 60000L).apply();
        try { if (travado(a)) a.stopLockTask(); } catch (Exception e) { android.util.Log.w("Quiosque", "pausa", e); }
    }

    // Desfaz tudo: solta a trava e devolve o aparelho ao normal.
    static void desativar(Activity a) {
        try {
            DevicePolicyManager d = dpm(a);
            String pkg = a.getPackageName();
            if (travado(a)) a.stopLockTask();
            if (d.isDeviceOwnerApp(pkg)) {
                d.clearPackagePersistentPreferredActivities(admin(a), pkg);
                d.clearDeviceOwnerApp(pkg);
            }
            a.getPackageManager().setComponentEnabledSetting(new ComponentName(pkg, ALIAS), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            prefs(a).edit().remove("pausaAte").apply();
        } catch (Exception e) {
            android.util.Log.w("Quiosque", "desativar", e);
        }
    }
}
`);

writeFileSync(join(javaDir, 'QuiosquePlugin.java'), `package br.com.smartshield.wms;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Quiosque")
public class QuiosquePlugin extends Plugin {
    private JSObject estado() {
        JSObject o = new JSObject();
        boolean dono = Quiosque.dono(getContext());
        o.put("dono", dono);
        o.put("travado", dono && Quiosque.travado(getContext()));
        o.put("pausaAte", dono ? Quiosque.pausaAte(getContext()) : 0);
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(estado());
    }

    @PluginMethod
    public void pausar(PluginCall call) {
        final int min = call.getInt("minutos", 5);
        getActivity().runOnUiThread(() -> {
            Quiosque.pausar(getActivity(), min);
            call.resolve(estado());
        });
    }

    @PluginMethod
    public void desativar(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Quiosque.desativar(getActivity());
            call.resolve(estado());
        });
    }
}
`);

let s = readFileSync(manifesto, 'utf8');
// o WMS só na vertical (o celular deitado não gira a tela)
if (!s.includes('android:screenOrientation')) {
  s = s.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="portrait"');
  if (!s.includes('android:screenOrientation="portrait"')) { console.error('não achei a MainActivity no manifesto'); process.exit(1); }
  writeFileSync(manifesto, s);
}
if (!s.includes('AdminReceiver')) {
  s = s.replace('</application>', [
    '    <receiver android:name=".AdminReceiver" android:permission="android.permission.BIND_DEVICE_ADMIN" android:exported="true">',
    '            <meta-data android:name="android.app.device_admin" android:resource="@xml/device_admin" />',
    '            <intent-filter><action android:name="android.app.action.DEVICE_ADMIN_ENABLED" /></intent-filter>',
    '        </receiver>',
    // tela inicial do quiosque: desligada por padrão, o app só liga quando é dono do aparelho (celular comum não pergunta "qual launcher?")
    '        <activity-alias android:name=".KioskHome" android:targetActivity=".MainActivity" android:enabled="false" android:exported="true">',
    '            <intent-filter>',
    '                <action android:name="android.intent.action.MAIN" />',
    '                <category android:name="android.intent.category.HOME" />',
    '                <category android:name="android.intent.category.DEFAULT" />',
    '            </intent-filter>',
    '        </activity-alias>',
    '    </application>'].join('\n'));
  writeFileSync(manifesto, s);
}
if (!s.includes('AdminReceiver')) { console.error('não achei </application> no manifesto'); process.exit(1); }
console.log('modo quiosque escrito (AdminReceiver, Quiosque, QuiosquePlugin, MainActivity, Avisos, raw/coleta.wav)');
