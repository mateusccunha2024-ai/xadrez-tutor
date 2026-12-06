package com.cunhac.xadreztutor;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;

import java.util.Calendar;

/**
 * Lembrete diário nativo (sem plugin): um alarme por vez.
 * Com permissão de alarme exato (ou Android < 12): alarme exato no horário.
 * Sem ela: alarmes imprecisos que podem atrasar até 75% do tempo que falta; então o alarme marca a metade do
 * caminho e vai se reagendando até ficar a poucos minutos do horário (precisão de ~10 min, mesmo em economia de bateria).
 * O serviço de avisos (quando ligado) também confere a cada 30 s.
 */
public class LembreteReceiver extends BroadcastReceiver {
    static final String PREFS = "xt_lembrete";
    static final String CANAL = "lembrete";
    static final int ID = 4101;
    private static final long PERTO_MS = 12 * 60_000L;

    @Override
    public void onReceive(Context c, Intent i) {
        verificar(c);
        agendar(c);
    }

    /** Guarda a configuração vinda do app e agenda. Se o horário de hoje já passou, só vale a partir de amanhã. */
    static void configurar(Context c, boolean ativo, int hora, int minuto, String titulo, JSONArray frases) {
        SharedPreferences.Editor ed = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean("ativo", ativo).putInt("hora", hora).putInt("minuto", minuto)
            .putString("titulo", titulo == null || titulo.isEmpty() ? "Xadrez Tutor" : titulo)
            .putString("frases", frases == null ? "[]" : frases.toString());
        long agora = System.currentTimeMillis();
        ed.putInt("ultimoDia", horarioDe(agora, hora, minuto) <= agora ? dia(agora) : 0);
        ed.apply();
        agendar(c);
    }

    /** Mostra o lembrete se o horário de hoje já chegou e ele ainda não apareceu hoje. */
    static void verificar(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!p.getBoolean("ativo", false)) return;
        long agora = System.currentTimeMillis();
        int hoje = dia(agora);
        if (p.getInt("ultimoDia", 0) == hoje) return;
        if (agora < horarioDe(agora, p.getInt("hora", 19), p.getInt("minuto", 0))) return;
        p.edit().putInt("ultimoDia", hoje).apply();
        mostrar(c);
    }

    /** Notificação do lembrete (também usada pelo botão "Testar agora"). */
    static void mostrar(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        canal(c);
        String corpo = "Que tal 5 minutinhos de xadrez hoje?";
        try {
            JSONArray f = new JSONArray(p.getString("frases", "[]"));
            if (f.length() > 0) corpo = f.optString(Math.abs(dia(System.currentTimeMillis())) % f.length(), corpo);
        } catch (Exception ignorada) { /* usa a frase padrão */ }
        Intent abrir = new Intent(c, MainActivity.class);
        abrir.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, ID, abrir, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL) : new Notification.Builder(c);
        Notification n = b.setSmallIcon(R.drawable.ic_stat_xt)
            .setContentTitle(p.getString("titulo", "Xadrez Tutor"))
            .setContentText(corpo)
            .setStyle(new Notification.BigTextStyle().bigText(corpo))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER)
            .build();
        try {
            c.getSystemService(NotificationManager.class).notify(ID, n);
        } catch (SecurityException semPermissao) {
            // notificações desligadas para o app: nada a fazer aqui (o app mostra o aviso no Perfil)
        }
    }

    /** Agenda o próximo alarme (ou cancela se o lembrete está desligado). */
    static void agendar(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = PendingIntent.getBroadcast(c, ID, new Intent(c, LembreteReceiver.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        am.cancel(pi);
        if (!p.getBoolean("ativo", false)) return;
        long agora = System.currentTimeMillis();
        long alvo = proximo(agora, p.getInt("hora", 19), p.getInt("minuto", 0), p.getInt("ultimoDia", 0) == dia(agora));
        try {
            if (exatoPermitido(am)) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alvo, pi);
            } else {
                long falta = alvo - agora;
                long quando = falta <= PERTO_MS ? alvo : agora + falta / 2;
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pi);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alvo, pi);
        }
    }

    static boolean exatoPermitido(AlarmManager am) {
        return Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
    }

    static void canal(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(CANAL, "Lembrete diário", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("Um lembrete por dia para treinar, no horário escolhido");
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    /** Próximo horário: hoje, se ainda não passou e não foi mostrado hoje; senão amanhã. */
    static long proximo(long agora, int hora, int minuto, boolean jaHoje) {
        long hoje = horarioDe(agora, hora, minuto);
        if (!jaHoje && hoje > agora) return hoje;
        if (!jaHoje && hoje <= agora) return agora + 1000; // atrasou: mostra já
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(hoje);
        k.add(Calendar.DAY_OF_MONTH, 1);
        return k.getTimeInMillis();
    }

    static long horarioDe(long agora, int hora, int minuto) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(agora);
        k.set(Calendar.HOUR_OF_DAY, hora);
        k.set(Calendar.MINUTE, minuto);
        k.set(Calendar.SECOND, 0);
        k.set(Calendar.MILLISECOND, 0);
        return k.getTimeInMillis();
    }

    static int dia(long t) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(t);
        return k.get(Calendar.YEAR) * 10000 + (k.get(Calendar.MONTH) + 1) * 100 + k.get(Calendar.DAY_OF_MONTH);
    }
}
