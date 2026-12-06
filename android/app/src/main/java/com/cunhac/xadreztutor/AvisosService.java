package com.cunhac.xadreztutor;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Avisos com o app fechado (mesmo jeito do StomperBTC): serviço em primeiro plano com uma notificação fixa
 * discreta, que consulta o servidor a cada 30 s e avisa de mensagem, desafio, pedido de amizade, amizade aceita,
 * ligação perdida e "sua vez" nas partidas diárias. Não depende do Firebase.
 */
public class AvisosService extends Service {
    static final String PREFS = "xt_avisos";
    /** "avisos2": o canal antigo foi criado sem tela de bloqueio/vibração e o Android não deixa mudar isso depois. */
    static final String CH_AVISOS = "avisos2";
    static final String CH_SERVICO = "servico";
    private static final long INTERVALO_S = 300; // 5 min: o Firebase avisa na hora; isto é só a reserva (poupa o limite do servidor)
    /** O app está na tela? Então quem avisa é o próprio app (toast); aqui só atualiza o que já foi visto. */
    static volatile boolean primeiroPlano = false;

    private ScheduledExecutorService exec;
    private int proximoId = 9000;

    static void canais(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        try { nm.deleteNotificationChannel("avisos"); } catch (Exception ignorada) { /* já não existe */ }
        NotificationChannel a = new NotificationChannel(CH_AVISOS, "Mensagens e desafios", NotificationManager.IMPORTANCE_HIGH);
        a.setDescription("Mensagens, desafios, pedidos de amizade, duelos e sua vez nas partidas");
        a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        a.enableVibration(true);
        a.setVibrationPattern(new long[] { 0, 250, 120, 250 });
        a.enableLights(true);
        a.setShowBadge(true);
        nm.createNotificationChannel(a);
        NotificationChannel s = new NotificationChannel(CH_SERVICO, "Avisos em segundo plano", NotificationManager.IMPORTANCE_MIN);
        s.setDescription("Notificação fixa enquanto os avisos com o app fechado estão ligados");
        s.setShowBadge(false);
        nm.createNotificationChannel(s);
    }

    static boolean configurado(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, MODE_PRIVATE);
        return p.getBoolean("ligado", false) && !p.getString("token", "").isEmpty() && !p.getString("url", "").isEmpty();
    }

    static void iniciar(Context c) {
        if (!configurado(c)) return;
        Intent i = new Intent(c, AvisosService.class);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
        else c.startService(i);
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        canais(this);
        PendingIntent abrir = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH_SERVICO) : new Notification.Builder(this);
        Notification n = b.setSmallIcon(R.drawable.ic_stat_xt)
            .setContentTitle("Metchess")
            .setContentText("Avisos de mensagens e desafios ligados")
            .setContentIntent(abrir).setOngoing(true).build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(1, n);
        } catch (RuntimeException naoPermitido) {
            // Android 12+: início em segundo plano não permitido (ex.: após atualizar o app). O app religa ao abrir.
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!configurado(this)) { stopSelf(); return START_NOT_STICKY; }
        if (exec == null) {
            exec = Executors.newSingleThreadScheduledExecutor();
            exec.scheduleWithFixedDelay(this::consultar, 2, INTERVALO_S, TimeUnit.SECONDS);
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (exec != null) exec.shutdownNow();
        exec = null;
        super.onDestroy();
    }

    // ---------- consulta ----------

    private void consultar() {
        try {
            SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
            if (!configurado(this)) { stopSelf(); return; }
            try { LembreteReceiver.verificar(this); } catch (Throwable ignorada) { /* o alarme do lembrete cobre */ }
            String url = p.getString("url", ""), token = p.getString("token", ""), eu = p.getString("eu", "");
            // Linha de base por seção: se uma consulta falhar (servidor fora, 401), a próxima não pode
            // tratar tudo o que já existia como novidade e disparar uma enxurrada de avisos repetidos.
            SharedPreferences.Editor ed = p.edit();
            // Um pedido só (/online/avisos) traz conversas, amizades e partidas diárias; servidor antigo: 3 pedidos.
            JSONObject tudo = get(url + "/online/avisos", token);
            JSONObject rc, ra, rd;
            if (tudo != null) {
                rc = tudo.optJSONObject("conversas");
                ra = tudo.optJSONObject("estado");
                rd = tudo.optJSONObject("me");
            } else {
                rc = get(url + "/online/social/conversas", token);
                ra = get(url + "/online/social/estado", token);
                rd = get(url + "/online/me", token);
            }
            if (conversas(rc, eu, p, ed, !p.getBoolean("base_c", false))) ed.putBoolean("base_c", true);
            if (amizades(ra, p, ed, !p.getBoolean("base_a", false))) ed.putBoolean("base_a", true);
            if (diarias(rd, p, ed, !p.getBoolean("base_d", false))) ed.putBoolean("base_d", true);
            if (tudo != null && duelos(tudo.optJSONObject("duelos"), p, ed, !p.getBoolean("base_u", false))) ed.putBoolean("base_u", true);
            ed.apply();
        } catch (Throwable ignorada) {
            // (Throwable: uma falha inesperada não pode matar o agendador para sempre)
            // sem rede ou servidor fora: tenta de novo no próximo ciclo
        }
    }

    private boolean conversas(JSONObject r, String eu, SharedPreferences p, SharedPreferences.Editor ed, boolean primeira) throws Exception {
        if (r == null) return false;
        JSONArray cs = r.optJSONArray("conversas");
        if (cs == null) return false;
        JSONObject antes = new JSONObject(p.getString("naoLidas", "{}"));
        JSONObject agora = new JSONObject();
        for (int i = 0; i < cs.length(); i++) {
            JSONObject c = cs.getJSONObject(i);
            String id = c.optString("id");
            int nl = c.optInt("naoLidas", 0);
            agora.put(id, nl);
            JSONObject m = c.optJSONObject("ultima");
            if (primeira || m == null || nl <= antes.optInt(id, 0) || eu.equals(m.optString("de"))) continue;
            String quem = m.optString("apelido", "Amigo");
            String tipo = m.optString("tipo");
            JSONObject d = m.optJSONObject("desafio");
            if ("desafio".equals(tipo) && d != null) {
                avisar(quem + " te desafiou!", "Toque para aceitar ou recusar.", "desafio", id, d.optString("codigo"), d.optString("ritmo"), d.optBoolean("valendo") ? "1" : "0", quem, "");
            } else {
                String grupo = "grupo".equals(c.optString("tipo")) && !c.optString("nome").isEmpty() ? " em " + c.optString("nome") : "";
                avisar(quem + grupo, resumo(m), "msg", id, "", "", "", quem, "");
            }
        }
        ed.putString("naoLidas", agora.toString());
        return true;
    }

    private boolean amizades(JSONObject r, SharedPreferences p, SharedPreferences.Editor ed, boolean primeira) throws Exception {
        if (r == null) return false;
        Set<String> pedAntes = p.getStringSet("pedidos", new HashSet<>());
        Set<String> amiAntes = p.getStringSet("amigos", new HashSet<>());
        Set<String> ped = new HashSet<>(), ami = new HashSet<>();
        JSONArray rec = r.optJSONArray("recebidos");
        if (rec != null) for (int i = 0; i < rec.length(); i++) {
            JSONObject x = rec.getJSONObject(i);
            String id = x.optString("id");
            ped.add(id);
            if (!primeira && !pedAntes.contains(id)) avisar("Pedido de amizade", x.optString("apelido") + " quer ser seu amigo", "pedido", "", "", "", "", "", "");
        }
        JSONArray am = r.optJSONArray("amigos");
        if (am != null) for (int i = 0; i < am.length(); i++) {
            JSONObject x = am.getJSONObject(i);
            String id = x.optString("id");
            ami.add(id);
            if (!primeira && !amiAntes.isEmpty() && !amiAntes.contains(id)) avisar("Nova amizade", x.optString("apelido") + " agora é seu amigo", "amizade", "", "", "", "", "", "");
        }
        ed.putStringSet("pedidos", ped).putStringSet("amigos", ami);
        return true;
    }

    private boolean diarias(JSONObject r, SharedPreferences p, SharedPreferences.Editor ed, boolean primeira) throws Exception {
        if (r == null) return false;
        JSONArray ds = r.optJSONArray("diarias");
        JSONObject antes = new JSONObject(p.getString("vez", "{}"));
        JSONObject agora = new JSONObject();
        if (ds != null) for (int i = 0; i < ds.length(); i++) {
            JSONObject d = ds.getJSONObject(i);
            String jogo = d.optString("jogoId");
            boolean minha = d.optString("vez").equals(d.optString("cor"));
            int lances = d.optInt("lances", 0);
            if (!minha) continue;
            agora.put(jogo, lances);
            if (!primeira && antes.optInt(jogo, -1) != lances) {
                avisar("Sua vez", "Sua vez contra " + d.optString("adversario", "seu adversário"), "vez", "", "", d.optString("ritmo"), "", "", jogo);
            }
        }
        ed.putString("vez", agora.toString());
        return true;
    }

    private static String resumo(JSONObject m) {
        if (m.optBoolean("apagada")) return "Mensagem apagada";
        switch (m.optString("tipo")) {
            case "imagem": return "📷 Foto";
            case "audio": return "🎤 Áudio";
            case "ligacao": {
                JSONObject l = m.optJSONObject("ligacao");
                return l != null && l.optBoolean("perdida") ? "Ligação perdida" : "Ligação";
            }
            default: {
                String t = m.optString("texto", "").replaceAll("\\s+", " ").trim();
                if (t.isEmpty()) return "Nova mensagem";
                return t.length() > 120 ? t.substring(0, 119) + "…" : t;
            }
        }
    }

    // ---------- notificação ----------

    /** Duelos de puzzle: novo desafio recebido ou resultado pronto (campo opcional de /online/avisos). */
    private boolean duelos(JSONObject r, SharedPreferences p, SharedPreferences.Editor ed, boolean primeira) throws Exception {
        JSONObject antes = new JSONObject(p.getString("duelos", "{}"));
        JSONObject agora = new JSONObject();
        JSONArray pend = r == null ? null : r.optJSONArray("pendentes");
        JSONArray res = r == null ? null : r.optJSONArray("resultados");
        if (pend != null) for (int i = 0; i < pend.length(); i++) {
            JSONObject d = pend.getJSONObject(i);
            String k = "p" + d.optString("id");
            agora.put(k, 1);
            if (!primeira && !antes.has(k)) avisar("Duelo de puzzles", d.optString("de", "Um amigo") + " te desafiou para um duelo de puzzles", "duelo", "", "", "", "", "", "");
        }
        if (res != null) for (int i = 0; i < res.length(); i++) {
            JSONObject d = res.getJSONObject(i);
            String k = "r" + d.optString("id");
            agora.put(k, 1);
            if (!primeira && !antes.has(k)) avisar("Duelo terminado", "Saiu o resultado do duelo com " + d.optString("outro", "seu amigo"), "duelo", "", "", "", "", "", "");
        }
        ed.putString("duelos", agora.toString());
        return true;
    }

    /** Categoria (Perfil → Notificações) de cada tipo de aviso. */
    static String categoria(String tipo) {
        if ("pedido".equals(tipo) || "amizade".equals(tipo)) return "amizade";
        if ("frase".equals(tipo)) return "msg";
        return tipo;
    }

    static boolean desligado(Context c, String tipo) {
        String off = "," + c.getSharedPreferences(PREFS, MODE_PRIVATE).getString("off", "") + ",";
        return off.contains("," + categoria(tipo) + ",");
    }

    /** "Testar notificação" em Perfil → Notificações: mostra um aviso no mesmo canal (pop-up + tela de bloqueio). */
    static boolean testar(Context c) {
        canais(c);
        PendingIntent pi = PendingIntent.getActivity(c, 8999, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH_AVISOS) : new Notification.Builder(c);
        Notification n = estilo(b).setSmallIcon(R.drawable.ic_stat_xt).setContentTitle("Metchess")
            .setContentText("Notificação de teste: está tudo funcionando! ♞").setContentIntent(pi).setAutoCancel(true).build();
        try { c.getSystemService(NotificationManager.class).notify(8999, n); return true; } catch (SecurityException semPermissao) { return false; }
    }

    /** Pop-up e tela de bloqueio também no Android antigo (sem canais). */
    @SuppressWarnings("deprecation")
    static Notification.Builder estilo(Notification.Builder b) {
        b.setVisibility(Notification.VISIBILITY_PUBLIC).setShowWhen(true);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_MAX).setDefaults(Notification.DEFAULT_ALL);
        return b;
    }

    private void avisar(String titulo, String corpo, String tipo, String conversa, String codigo, String ritmo, String valendo, String apelido, String jogoId) {
        if (primeiroPlano) return; // o app na tela já mostra
        if (desligado(this, tipo)) return; // a pessoa desligou esse tipo em Perfil → Notificações
        int id = proximoId = proximoId >= 9999 ? 9000 : proximoId + 1;
        Intent abrir = new Intent(this, MainActivity.class);
        abrir.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        abrir.putExtra("xt_tipo", tipo);
        abrir.putExtra("xt_conversa", conversa);
        abrir.putExtra("xt_codigo", codigo);
        abrir.putExtra("xt_ritmo", ritmo);
        abrir.putExtra("xt_valendo", valendo);
        abrir.putExtra("xt_apelido", apelido);
        abrir.putExtra("xt_jogoId", jogoId);
        PendingIntent pi = PendingIntent.getActivity(this, id, abrir, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH_AVISOS) : new Notification.Builder(this);
        Notification n = estilo(b).setSmallIcon(R.drawable.ic_stat_xt)
            .setContentTitle(titulo)
            .setContentText(corpo)
            .setStyle(new Notification.BigTextStyle().bigText(corpo))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setCategory("vez".equals(tipo) || "desafio".equals(tipo) ? Notification.CATEGORY_EVENT : Notification.CATEGORY_MESSAGE)
            .build();
        try {
            getSystemService(NotificationManager.class).notify(id, n);
        } catch (SecurityException semPermissao) {
            // notificações desligadas pelo usuário
        }
    }

    // ---------- rede ----------

    private static JSONObject get(String endereco, String token) throws Exception {
        URL u = new URL(endereco);
        if (!"https".equals(u.getProtocol())) return null;
        HttpURLConnection c = (HttpURLConnection) u.openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("authorization", "Bearer " + token);
        try {
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16 * 1024];
                int n;
                long total = 0;
                while ((n = in.read(buf)) > 0) {
                    total += n;
                    if (total > 2_000_000) return null;
                    out.write(buf, 0, n);
                }
                return new JSONObject(out.toString("UTF-8"));
            }
        } finally {
            c.disconnect();
        }
    }
}
