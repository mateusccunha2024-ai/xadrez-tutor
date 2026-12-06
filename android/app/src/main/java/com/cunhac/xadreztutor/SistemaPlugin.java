package com.cunhac.xadreztutor;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Permissão de notificações do próprio app (não depende do Firebase):
 * consulta se estão ligadas, mostra o pedido do Android (13+) e abre os ajustes de notificação do app.
 */
@CapacitorPlugin(
    name = "Sistema",
    permissions = { @Permission(strings = { "android.permission.POST_NOTIFICATIONS" }, alias = "notificacoes") }
)
public class SistemaPlugin extends Plugin {

    private JSObject estado() {
        JSObject r = new JSObject();
        r.put("ligadas", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        r.put("permissao", Build.VERSION.SDK_INT >= 33 ? getPermissionState("notificacoes").toString() : "granted");
        return r;
    }

    @PluginMethod
    public void estadoNotificacoes(PluginCall call) {
        call.resolve(estado());
    }

    /** Mostra o pedido do Android; se já foi negado de vez, o Android não mostra e o app abre os ajustes. */
    @PluginMethod
    public void pedirNotificacoes(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notificacoes") != PermissionState.GRANTED) {
            requestPermissionForAlias("notificacoes", call, "aposPedido");
            return;
        }
        call.resolve(estado());
    }

    @PermissionCallback
    private void aposPedido(PluginCall call) {
        call.resolve(estado());
    }

    @PluginMethod
    public void abrirAjustesNotificacoes(PluginCall call) {
        String pkg = getContext().getPackageName();
        Intent i;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            i.putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (Exception e) {
            Intent j = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
            j.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(j);
        }
        call.resolve();
    }

    // ---------- lembrete diário (LembreteReceiver) ----------

    /** {ativo, hora, minuto, titulo, frases[]}: guarda e agenda o alarme nativo. */
    @PluginMethod
    public void configurarLembrete(PluginCall call) {
        Boolean ativo = call.getBoolean("ativo", false);
        Integer hora = call.getInt("hora", 19), minuto = call.getInt("minuto", 0);
        if (hora == null || minuto == null || hora < 0 || hora > 23 || minuto < 0 || minuto > 59) {
            call.reject("Horário inválido");
            return;
        }
        try {
            LembreteReceiver.configurar(getContext(), ativo != null && ativo, hora, minuto, call.getString("titulo", ""), call.getArray("frases", new JSArray()));
            call.resolve(estadoLembrete());
        } catch (Exception e) {
            call.reject("Não deu para agendar o lembrete: " + e.getMessage());
        }
    }

    /** Mostra o lembrete agora (para conferir se as notificações chegam). */
    @PluginMethod
    public void testarLembrete(PluginCall call) {
        LembreteReceiver.mostrar(getContext());
        call.resolve(estado());
    }

    private JSObject estadoLembrete() {
        JSObject r = estado();
        android.app.AlarmManager am = (android.app.AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        r.put("exato", LembreteReceiver.exatoPermitido(am));
        return r;
    }

    // ---------- widget do puzzle do dia (PuzzleWidget) ----------

    /** {fen, titulo, rota}: guarda a posição do puzzle do dia e redesenha o widget. */
    @PluginMethod
    public void salvarPuzzleDoDia(PluginCall call) {
        String fen = call.getString("fen", "");
        if (fen == null || fen.split(" ").length < 2) {
            call.reject("Posição inválida");
            return;
        }
        PuzzleWidget.gravar(getContext(), fen, call.getString("titulo", ""), call.getString("rota", ""));
        call.resolve();
    }

    // ---------- avisos com o app fechado (AvisosService) ----------

    @Override
    public void load() {
        AvisosService.canais(getContext());
        LembreteReceiver.canal(getContext());
        try { LembreteReceiver.agendar(getContext()); } catch (Exception ignorada) { /* reagenda na próxima abertura */ }
        if (getActivity() != null) entregarToque(getActivity().getIntent());
        try {
            if (getActivity() != null) guardarCompartilhado(getActivity().getIntent(), false);
        } catch (Exception ignorada) { /* sem intent inicial */ }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        entregarToque(intent);
        guardarCompartilhado(intent, true);
    }

    /** Toque numa notificação do AvisosService: manda os dados para o app abrir a conversa/partida certa. */
    private void entregarToque(Intent i) {
        if (i != null && i.hasExtra("xt_rota")) {
            // toque no widget do puzzle do dia: o app abre a rota indicada
            JSObject r = new JSObject();
            r.put("rota", i.getStringExtra("xt_rota"));
            i.removeExtra("xt_rota");
            notifyListeners("abrirRota", r, true);
        }
        if (i == null || !i.hasExtra("xt_tipo")) return;
        JSObject d = new JSObject();
        for (String k : new String[] { "tipo", "conversa", "codigo", "ritmo", "valendo", "apelido", "jogoId" }) {
            String v = i.getStringExtra("xt_" + k);
            if (v != null && !v.isEmpty()) d.put(k, v);
        }
        i.removeExtra("xt_tipo");
        notifyListeners("avisoTocado", d, true);
    }

    /** Liga os avisos com o app fechado: guarda servidor e conta e inicia o serviço. */
    @PluginMethod
    public void ligarAvisos(PluginCall call) {
        String url = call.getString("url", "");
        String token = call.getString("token", "");
        String eu = call.getString("eu", "");
        if (url == null || !url.startsWith("https://") || token == null || token.isEmpty()) {
            call.reject("Conta ou servidor inválido");
            return;
        }
        SharedPreferences p = getContext().getSharedPreferences(AvisosService.PREFS, Context.MODE_PRIVATE);
        boolean mudouConta = !token.equals(p.getString("token", ""));
        String off = call.getString("off", "");
        SharedPreferences.Editor ed = p.edit().putBoolean("ligado", true).putString("url", url).putString("token", token).putString("eu", eu == null ? "" : eu).putString("off", off == null ? "" : off);
        // conta nova ou avisos que estavam desligados: recomeça a linha de base (não avisa o que já existia)
        if (mudouConta || !p.getBoolean("ligado", false)) ed.putBoolean("base_c", false).putBoolean("base_a", false).putBoolean("base_d", false);
        ed.apply();
        try {
            AvisosService.iniciar(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("Não deu para ligar os avisos: " + e.getMessage());
        }
    }

    /** Categorias desligadas (msg, desafio, amizade, vez, duelo), separadas por vírgula. */
    @PluginMethod
    public void prefsAvisos(PluginCall call) {
        String off = call.getString("off", "");
        getContext().getSharedPreferences(AvisosService.PREFS, Context.MODE_PRIVATE).edit().putString("off", off == null ? "" : off).apply();
        call.resolve();
    }

    @PluginMethod
    public void testarAviso(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", AvisosService.testar(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void desligarAvisos(PluginCall call) {
        getContext().getSharedPreferences(AvisosService.PREFS, Context.MODE_PRIVATE).edit().putBoolean("ligado", false).apply();
        getContext().stopService(new Intent(getContext(), AvisosService.class));
        call.resolve();
    }

    // ---------- imagens compartilhadas (WhatsApp: compartilhar imagem -> Metchess) ----------
    private static final int MAX_IMAGENS = 8;
    private static final int MAX_BYTES_IMAGEM = 3 * 1024 * 1024;
    private final java.util.ArrayList<Uri> compartilhadas = new java.util.ArrayList<>();

    /** Guarda só as URIs (a leitura dos bytes fica para imagensCompartilhadas). */
    @SuppressWarnings("deprecation")
    private void guardarCompartilhado(Intent it, boolean avisar) {
        if (it == null) return;
        String acao = it.getAction();
        boolean um = Intent.ACTION_SEND.equals(acao);
        if (!um && !Intent.ACTION_SEND_MULTIPLE.equals(acao)) return;
        String tipo = it.getType();
        if (tipo == null || !tipo.startsWith("image/")) return;
        java.util.ArrayList<Uri> novas = new java.util.ArrayList<>();
        try {
            if (um) {
                Uri u = it.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) novas.add(u);
            } else {
                java.util.ArrayList<Uri> l = it.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (l != null) novas.addAll(l);
            }
        } catch (Exception e) {
            return;
        }
        it.setAction(null); // não reprocessa o mesmo compartilhamento
        if (novas.isEmpty()) return;
        synchronized (compartilhadas) {
            for (Uri u : novas) {
                if (compartilhadas.size() < MAX_IMAGENS) compartilhadas.add(u);
            }
        }
        if (avisar) notifyListeners("compartilhado", new JSObject());
    }

    /** Entrega (e esvazia) as imagens recebidas: [{mime, b64}]. Arquivos grandes demais ou ilegíveis são ignorados. */
    @PluginMethod
    public void imagensCompartilhadas(PluginCall call) {
        java.util.ArrayList<Uri> lista;
        synchronized (compartilhadas) {
            lista = new java.util.ArrayList<>(compartilhadas);
            compartilhadas.clear();
        }
        JSArray arr = new JSArray();
        for (Uri u : lista) {
            java.io.InputStream in = null;
            try {
                String mime = getContext().getContentResolver().getType(u);
                in = getContext().getContentResolver().openInputStream(u);
                if (in == null) continue;
                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                int total = 0;
                boolean grande = false;
                while ((n = in.read(buf)) > 0) {
                    total += n;
                    if (total > MAX_BYTES_IMAGEM) {
                        grande = true;
                        break;
                    }
                    out.write(buf, 0, n);
                }
                if (grande) continue;
                JSObject o = new JSObject();
                o.put("mime", mime == null ? "image/*" : mime);
                o.put("b64", android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP));
                arr.put(o);
            } catch (Exception ignorada) {
                /* arquivo sumiu ou sem permissão: pula */
            } finally {
                if (in != null) {
                    try {
                        in.close();
                    } catch (Exception ignorada2) { /* nada */ }
                }
            }
        }
        JSObject r = new JSObject();
        r.put("imagens", arr);
        call.resolve(r);
    }
}
