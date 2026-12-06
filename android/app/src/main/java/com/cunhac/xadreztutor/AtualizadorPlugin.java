package com.cunhac.xadreztutor;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Atualização dentro do app (só na versão do GitHub, não na da Play Store):
 * baixa o APK novo para o cache, apaga os antigos e abre o instalador do Android,
 * que pede a confirmação do usuário. O Android só aceita se a assinatura for a mesma do app instalado.
 */
@CapacitorPlugin(name = "Atualizador")
public class AtualizadorPlugin extends Plugin {
    private static final String PREFIXO = "https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/download/";
    private static final long MAX_BYTES = 200L * 1024 * 1024;
    /** Só um download por vez: dois ao mesmo tempo apagariam o arquivo parcial um do outro. */
    private static final java.util.concurrent.atomic.AtomicBoolean baixando = new java.util.concurrent.atomic.AtomicBoolean(false);

    private File pasta() {
        return new File(getContext().getCacheDir(), "atualizacao");
    }

    private void apagarTudo() {
        File d = pasta();
        File[] fs = d.listFiles();
        if (fs != null) for (File f : fs) //noinspection ResultOfMethodCallIgnored
            f.delete();
    }

    @PluginMethod
    public void limpar(PluginCall call) {
        apagarTudo();
        call.resolve();
    }

    @PluginMethod
    public void podeInstalar(PluginCall call) {
        JSObject r = new JSObject();
        r.put("pode", podeInstalarPacotes());
        call.resolve(r);
    }

    private boolean podeInstalarPacotes() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    /** Abre a tela do Android "Instalar apps desconhecidos" deste app. */
    @PluginMethod
    public void pedirPermissao(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    /** Baixa o APK (url dos releases do app) e devolve o caminho; apaga downloads antigos antes. */
    @PluginMethod
    public void baixar(PluginCall call) {
        final String url = call.getString("url", "");
        final int versao = call.getInt("versao", 0);
        if (url == null || !url.startsWith(PREFIXO) || !url.endsWith(".apk") || versao <= 0) {
            call.reject("Endereço de atualização inválido");
            return;
        }
        final File destino = new File(pasta(), "xadrez-tutor-" + versao + ".apk");
        if (destino.exists() && destino.length() > 0) {
            JSObject r = new JSObject();
            r.put("arquivo", destino.getAbsolutePath());
            call.resolve(r);
            return;
        }
        if (!baixando.compareAndSet(false, true)) {
            call.reject("Já está baixando a atualização");
            return;
        }
        new Thread(() -> {
            File tmp = new File(pasta(), "baixando.tmp");
            try {
                //noinspection ResultOfMethodCallIgnored
                pasta().mkdirs();
                apagarTudo();
                HttpURLConnection c = abrir(url);
                long total = tamanho(c);
                if (total > MAX_BYTES) throw new Exception("Arquivo grande demais");
                long lido = 0;
                int ultimo = -1;
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(tmp)) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        lido += n;
                        if (lido > MAX_BYTES) throw new Exception("Arquivo grande demais");
                        out.write(buf, 0, n);
                        if (total > 0) {
                            int pct = (int) (lido * 100 / total);
                            if (pct != ultimo) {
                                ultimo = pct;
                                JSObject p = new JSObject();
                                p.put("pct", pct);
                                notifyListeners("progresso", p);
                            }
                        }
                    }
                } finally {
                    c.disconnect();
                }
                if (lido == 0 || !tmp.renameTo(destino)) throw new Exception("Falha ao salvar a atualização");
                JSObject r = new JSObject();
                r.put("arquivo", destino.getAbsolutePath());
                call.resolve(r);
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
                call.reject(e.getMessage() != null ? e.getMessage() : "Falha no download");
            } finally {
                baixando.set(false);
            }
        }).start();
    }

    private static long tamanho(HttpURLConnection c) {
        try { return Long.parseLong(c.getHeaderField("Content-Length")); } catch (Exception e) { return -1; }
    }

    /** Segue redirecionamentos só em https (o GitHub manda o arquivo de outro domínio). */
    private HttpURLConnection abrir(String endereco) throws Exception {
        String atual = endereco;
        for (int i = 0; i < 6; i++) {
            URL u = new URL(atual);
            if (!"https".equals(u.getProtocol())) throw new Exception("Download inseguro recusado");
            HttpURLConnection c = (HttpURLConnection) u.openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null) throw new Exception("Redirecionamento inválido");
                atual = new URL(u, loc).toString();
                continue;
            }
            if (code != 200) {
                c.disconnect();
                throw new Exception("Servidor respondeu " + code);
            }
            return c;
        }
        throw new Exception("Redirecionamentos demais");
    }

    /** Abre o instalador do Android para o APK baixado (o Android pede a confirmação). */
    @PluginMethod
    public void instalar(PluginCall call) {
        String caminho = call.getString("arquivo", "");
        File f = caminho == null ? null : new File(caminho);
        if (f == null || !f.exists() || !f.getParentFile().equals(pasta())) {
            call.reject("Atualização não encontrada");
            return;
        }
        if (!podeInstalarPacotes()) {
            JSObject r = new JSObject();
            r.put("precisaPermissao", true);
            call.resolve(r);
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        JSObject r = new JSObject();
        r.put("precisaPermissao", false);
        call.resolve(r);
    }
}
