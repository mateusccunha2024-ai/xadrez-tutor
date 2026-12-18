package com.cunhac.xadreztutor;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.res.AssetManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Atualização da parte web sem APK novo (veja {@link PacoteWeb}).
 *
 * Ciclo: o app chama {@code verificar} → a versão nova é montada numa pasta e fica "pendente".
 * Na próxima abertura ({@link #aoAbrir}) o Capacitor passa a servir essa pasta ("testando").
 * Se o app abrir direito, o JS chama {@code pronto} e ela vira a "atual".
 * Se o app fechar sem chamar {@code pronto} (tela branca, erro), na abertura seguinte volta para a anterior
 * e essa versão fica bloqueada. APK novo instalado = tudo apagado (o APK traz a versão dele).
 */
@CapacitorPlugin(name = "AtualizacaoWeb")
public class AtualizacaoWebPlugin extends Plugin {
    private static final String PREFS = "xt_atualizacao_web";
    private static final String APK = "apk";
    private static final String ATUAL = "atual";
    private static final String PENDENTE = "pendente";
    private static final String TESTANDO = "testando";
    private static final String BLOQUEADO = "bloqueado";

    private static final ExecutorService fila = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean rodando = new AtomicBoolean(false);

    static PacoteWeb.Config config() {
        return new PacoteWeb.Config(BuildConfig.LIVE_URL, BuildConfig.LIVE_CANAL, BuildConfig.NATIVE_ID, BuildConfig.LIVE_KEY);
    }

    static File raiz(Context c) {
        return new File(c.getFilesDir(), "web");
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static boolean pastaOk(String p) {
        return p != null && !p.isEmpty() && new File(p, PacoteWeb.MANIFESTO).isFile();
    }

    /** Chamado no MainActivity antes do Capacitor iniciar: escolhe qual versão web abrir. */
    public static void aoAbrir(Context c) {
        try {
            SharedPreferences sp = prefs(c);
            SharedPreferences cap = c.getSharedPreferences(com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME, Context.MODE_PRIVATE);
            String apk = idDoApk(c);
            if (!apk.equals(sp.getString(APK, ""))) {
                // APK novo (ou reinstalado): ele já traz a versão web dele; o que foi baixado antes não vale mais.
                PacoteWeb.apagar(raiz(c));
                sp.edit().clear().putString(APK, apk).commit();
                cap.edit().putString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, "").commit();
                return;
            }
            SharedPreferences.Editor e = sp.edit();
            String atual = sp.getString(ATUAL, "");
            String testando = sp.getString(TESTANDO, "");
            if (!testando.isEmpty()) {
                // abriu a versão nova e não confirmou: volta para a anterior e não tenta mais esta
                e.putInt(BLOQUEADO, PacoteWeb.buildDaPasta(testando)).putString(TESTANDO, "");
                PacoteWeb.apagar(new File(testando));
                testando = "";
            }
            String usar = pastaOk(atual) ? atual : "";
            if (!pastaOk(atual)) e.putString(ATUAL, "");
            String pendente = sp.getString(PENDENTE, "");
            if (pastaOk(pendente) && PacoteWeb.buildDaPasta(pendente) > PacoteWeb.buildDaPasta(usar)) {
                usar = pendente;
                e.putString(TESTANDO, pendente).putString(PENDENTE, "");
            } else if (!pendente.isEmpty()) {
                e.putString(PENDENTE, "");
            }
            e.commit();
            cap.edit().putString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, usar).commit();
        } catch (Exception ignorada) {
            // na dúvida, abre a versão que veio no APK
            try {
                c.getSharedPreferences(com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME, Context.MODE_PRIVATE)
                    .edit().putString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, "").commit();
            } catch (Exception nada) { /* segue */ }
        }
    }

    private static String idDoApk(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return BuildConfig.VERSION_CODE + ":" + p.lastUpdateTime;
        } catch (Exception e) {
            return Integer.toString(BuildConfig.VERSION_CODE);
        }
    }

    /** O app abriu direito com a versão atual: confirma e apaga as pastas que não servem mais. */
    @PluginMethod
    public void pronto(PluginCall call) {
        Context c = getContext();
        SharedPreferences sp = prefs(c);
        String testando = sp.getString(TESTANDO, "");
        if (!testando.isEmpty()) sp.edit().putString(ATUAL, testando).putString(TESTANDO, "").commit();
        // na mesma fila da procura: lê o estado na hora de apagar, para não levar uma versão que acabou de chegar
        fila.execute(() -> PacoteWeb.limparMenos(raiz(c),
            Arrays.asList(sp.getString(ATUAL, ""), sp.getString(PENDENTE, ""), sp.getString(TESTANDO, ""))));
        call.resolve(estadoAtual());
    }

    @PluginMethod
    public void estado(PluginCall call) {
        call.resolve(estadoAtual());
    }

    private JSObject estadoAtual() {
        SharedPreferences sp = prefs(getContext());
        JSObject r = new JSObject();
        r.put("ligado", config().ligado());
        r.put("apk", BuildConfig.VERSION_CODE);
        r.put("atual", Math.max(BuildConfig.VERSION_CODE, PacoteWeb.buildDaPasta(sp.getString(ATUAL, ""))));
        r.put("pendente", PacoteWeb.buildDaPasta(sp.getString(PENDENTE, "")));
        return r;
    }

    /** Procura versão nova e deixa pronta para a próxima abertura. Uma procura por vez. */
    @PluginMethod
    public void verificar(PluginCall call) {
        final PacoteWeb.Config cfg = config();
        if (!cfg.ligado()) { JSObject r = estadoAtual(); r.put("novo", 0); call.resolve(r); return; }
        if (!rodando.compareAndSet(false, true)) { call.reject("já procurando"); return; }
        final Context c = getContext();
        fila.execute(() -> {
            try {
                SharedPreferences sp = prefs(c);
                String testando = sp.getString(TESTANDO, "");
                String atual = !testando.isEmpty() ? testando : sp.getString(ATUAL, "");
                String pendente = sp.getString(PENDENTE, "");
                // base para copiar o que não mudou: a pendente (mais nova), senão a que está rodando, senão a do APK
                String basePasta = pastaOk(pendente) ? pendente : pastaOk(atual) ? atual : "";
                PacoteWeb.Fonte fonte = basePasta.isEmpty() ? doApk(c.getAssets()) : PacoteWeb.pasta(new File(basePasta));
                int buildAtual = Math.max(BuildConfig.VERSION_CODE, PacoteWeb.buildDaPasta(basePasta));
                File raiz = raiz(c);
                if (!raiz.isDirectory() && !raiz.mkdirs()) throw new IOException("sem espaço");
                PacoteWeb.Resultado r = PacoteWeb.preparar(cfg, new PacoteWeb.RedeHttp(cfg.base), fonte, raiz,
                    buildAtual, sp.getInt(BLOQUEADO, 0));
                if (r.pasta != null) {
                    String nova = r.pasta.getAbsolutePath();
                    sp.edit().putString(PENDENTE, nova).commit();
                    if (pastaOk(pendente) && !pendente.equals(nova)) PacoteWeb.apagar(new File(pendente));
                }
                JSObject o = estadoAtual();
                o.put("novo", r.build);
                o.put("baixados", r.baixados);
                call.resolve(o);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "falha" : e.getMessage());
            } finally {
                rodando.set(false);
            }
        });
    }

    /** A versão web que veio dentro do APK (assets/public). */
    static PacoteWeb.Fonte doApk(final AssetManager am) {
        return new PacoteWeb.Fonte() {
            @Override public byte[] manifesto() {
                try (InputStream in = am.open("public/" + PacoteWeb.MANIFESTO)) {
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    PacoteWeb.copiar(in, out, PacoteWeb.MAX_MANIFESTO);
                    return out.toByteArray();
                } catch (IOException e) {
                    return null;
                }
            }
            @Override public InputStream abrir(String caminho) throws IOException {
                if (!PacoteWeb.caminhoValido(caminho)) throw new IOException("caminho inválido");
                return am.open("public/" + caminho);
            }
        };
    }
}
