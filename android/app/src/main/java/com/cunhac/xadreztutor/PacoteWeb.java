package com.cunhac.xadreztutor;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Atualização da parte web do app sem APK novo (só Java puro, sem Android, para dar para testar no computador).
 *
 * O CI publica, a cada versão, a pasta web do app (a mesma que vai dentro do APK) e um manifesto {@code live.txt}
 * com o sha256 de cada arquivo, assinado com a chave que assina o APK ({@code live.sig}).
 * O app só aceita o pacote se: a assinatura confere com a chave pública que veio dentro do APK, o canal é o dele,
 * a parte nativa é a mesma (nativeId) e a versão é mais nova. Cada arquivo baixado tem o sha256 conferido.
 * Arquivos iguais aos da versão atual são copiados do aparelho, então só o que mudou vem pela rede.
 */
public final class PacoteWeb {
    private PacoteWeb() {}

    public static final String CABECALHO = "metchess-live 1";
    public static final String MANIFESTO = "live.txt";
    public static final String ASSINATURA = "live.sig";
    static final int MAX_ARQUIVOS = 5000;
    static final long MAX_ARQUIVO = 50L * 1024 * 1024;
    static final long MAX_TOTAL = 250L * 1024 * 1024;
    static final int MAX_MANIFESTO = 1024 * 1024;
    static final int MAX_ASSINATURA = 4096;

    private static final Pattern SEGMENTO = Pattern.compile("[A-Za-z0-9_@+\\-][A-Za-z0-9._@+\\-]*");
    private static final Pattern SHA = Pattern.compile("[0-9a-f]{64}");
    private static final Pattern NATIVO = Pattern.compile("[0-9a-f]{16,64}");
    private static final Pattern CANAL = Pattern.compile("[a-z]{1,16}");

    /** Um arquivo do pacote. */
    public static final class Arquivo {
        public final String caminho;
        public final String sha;
        public final long tamanho;
        Arquivo(String caminho, String sha, long tamanho) { this.caminho = caminho; this.sha = sha; this.tamanho = tamanho; }
    }

    /** O manifesto já validado. */
    public static final class Manifesto {
        public final int build;
        public final String canal;
        public final String nativo;
        public final Map<String, Arquivo> arquivos;
        Manifesto(int build, String canal, String nativo, Map<String, Arquivo> arquivos) {
            this.build = build; this.canal = canal; this.nativo = nativo; this.arquivos = arquivos;
        }
    }

    /** Caminho relativo seguro: sem "..", sem barra no começo, sem arquivo oculto, só caracteres comuns. */
    public static boolean caminhoValido(String c) {
        if (c == null || c.isEmpty() || c.length() > 300) return false;
        for (String s : c.split("/", -1)) {
            if (!SEGMENTO.matcher(s).matches()) return false;
        }
        return !c.equals(MANIFESTO) && !c.equals(ASSINATURA);
    }

    /** Lê e valida o manifesto. Qualquer coisa estranha = exceção (o pacote é recusado). */
    public static Manifesto ler(byte[] dados) throws IOException {
        String txt = new String(dados, StandardCharsets.UTF_8);
        String[] linhas = txt.split("\n", -1);
        if (linhas.length < 5 || !linhas[0].equals(CABECALHO)) throw new IOException("cabeçalho inválido");
        Integer build = null;
        String canal = null, nativo = null;
        Map<String, Arquivo> arquivos = new LinkedHashMap<>();
        long total = 0;
        for (int i = 1; i < linhas.length; i++) {
            String l = linhas[i];
            if (l.isEmpty()) {
                if (i == linhas.length - 1) break; // só a quebra final
                throw new IOException("linha vazia");
            }
            String[] p = l.split(" ", -1);
            switch (p[0]) {
                case "build":
                    if (p.length != 2 || build != null || !p[1].matches("[1-9][0-9]{0,8}")) throw new IOException("build inválido");
                    build = Integer.parseInt(p[1]);
                    break;
                case "canal":
                    if (p.length != 2 || canal != null || !CANAL.matcher(p[1]).matches()) throw new IOException("canal inválido");
                    canal = p[1];
                    break;
                case "nativo":
                    if (p.length != 2 || nativo != null || !NATIVO.matcher(p[1]).matches()) throw new IOException("nativo inválido");
                    nativo = p[1];
                    break;
                case "arquivo": {
                    if (p.length != 4 || !SHA.matcher(p[1]).matches() || !p[2].matches("0|[1-9][0-9]{0,9}") || !caminhoValido(p[3]))
                        throw new IOException("arquivo inválido na linha " + (i + 1));
                    long tam = Long.parseLong(p[2]);
                    if (tam > MAX_ARQUIVO) throw new IOException("arquivo grande demais");
                    total += tam;
                    if (arquivos.containsKey(p[3])) throw new IOException("arquivo repetido");
                    arquivos.put(p[3], new Arquivo(p[3], p[1], tam));
                    if (arquivos.size() > MAX_ARQUIVOS || total > MAX_TOTAL) throw new IOException("pacote grande demais");
                    break;
                }
                default:
                    throw new IOException("linha desconhecida");
            }
        }
        if (build == null || canal == null || nativo == null) throw new IOException("manifesto incompleto");
        if (!arquivos.containsKey("index.html")) throw new IOException("sem index.html");
        // pasta e arquivo com o mesmo nome não cabem no disco
        for (String c : arquivos.keySet()) {
            int k = c.indexOf('/');
            while (k > 0) {
                if (arquivos.containsKey(c.substring(0, k))) throw new IOException("caminho em conflito");
                k = c.indexOf('/', k + 1);
            }
        }
        return new Manifesto(build, canal, nativo, arquivos);
    }

    /** Confere a assinatura do manifesto com a chave pública (X.509 em base64) que veio dentro do APK. */
    public static boolean assinaturaOk(byte[] manifesto, byte[] assinatura, String chaveB64) {
        if (chaveB64 == null || chaveB64.isEmpty() || assinatura == null || assinatura.length == 0) return false;
        try {
            byte[] der = Base64.getDecoder().decode(chaveB64.trim());
            PublicKey k = null;
            String alg = null;
            for (String tipo : new String[] {"RSA", "EC"}) {
                try {
                    k = KeyFactory.getInstance(tipo).generatePublic(new X509EncodedKeySpec(der));
                    alg = tipo.equals("RSA") ? "SHA256withRSA" : "SHA256withECDSA";
                    break;
                } catch (Exception ignorada) { /* tenta o outro tipo */ }
            }
            if (k == null) return false;
            Signature s = Signature.getInstance(alg);
            s.initVerify(k);
            s.update(manifesto);
            return s.verify(assinatura);
        } catch (Exception e) {
            return false;
        }
    }

    /** O CI grava a assinatura em base64 (uma linha). */
    public static byte[] decodificarAssinatura(byte[] dados) {
        try {
            String s = new String(dados, StandardCharsets.US_ASCII).trim();
            if (s.isEmpty() || s.length() > MAX_ASSINATURA) return null;
            return Base64.getDecoder().decode(s);
        } catch (Exception e) {
            return null;
        }
    }

    /* ---------------- rede ---------------- */

    /** Baixa um arquivo inteiro (com teto de tamanho). */
    public interface Rede {
        byte[] baixar(String url, long max) throws IOException;
        void baixarPara(String url, OutputStream out, long max) throws IOException;
    }

    /** HTTPS só para o mesmo host da base; redirecionamento só dentro do mesmo host (a Cloudflare tira o ".html"). */
    public static final class RedeHttp implements Rede {
        private final String host;
        private final int porta;
        public RedeHttp(String base) throws IOException {
            URI u = URI.create(base);
            if (!"https".equals(u.getScheme()) || u.getHost() == null) throw new IOException("base precisa ser https");
            host = u.getHost();
            porta = u.getPort();
        }

        private HttpURLConnection abrir(String url) throws IOException {
            String atual = url;
            for (int i = 0; i < 4; i++) {
                URL u = new URL(atual);
                if (!"https".equals(u.getProtocol()) || !host.equals(u.getHost()) || u.getPort() != porta) throw new IOException("host não permitido");
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setRequestProperty("Cache-Control", "no-cache");
                int st = c.getResponseCode();
                if (st >= 300 && st < 400) {
                    String loc = c.getHeaderField("Location");
                    c.disconnect();
                    if (loc == null) throw new IOException("redirecionamento sem destino");
                    atual = new URL(u, loc).toString();
                    continue;
                }
                if (st != 200) { c.disconnect(); throw new IOException("HTTP " + st); }
                return c;
            }
            throw new IOException("redirecionamentos demais");
        }

        @Override public byte[] baixar(String url, long max) throws IOException {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            baixarPara(url, out, max);
            return out.toByteArray();
        }

        @Override public void baixarPara(String url, OutputStream out, long max) throws IOException {
            HttpURLConnection c = abrir(url);
            try (InputStream in = c.getInputStream()) {
                copiar(in, out, max);
            } finally {
                c.disconnect();
            }
        }
    }

    static long copiar(InputStream in, OutputStream out, long max) throws IOException {
        byte[] buf = new byte[64 * 1024];
        long n = 0;
        int r;
        while ((r = in.read(buf)) != -1) {
            n += r;
            if (n > max) throw new IOException("arquivo maior que o esperado");
            out.write(buf, 0, r);
        }
        return n;
    }

    /* ---------------- montar o pacote no aparelho ---------------- */

    /** De onde copiar os arquivos que não mudaram (a versão que está rodando: do APK ou baixada antes). */
    public interface Fonte {
        /** Manifesto da versão atual, ou null se não houver. */
        byte[] manifesto();
        InputStream abrir(String caminho) throws IOException;
    }

    /** Fonte numa pasta do aparelho (pacote baixado antes). */
    public static Fonte pasta(final File dir) {
        return new Fonte() {
            @Override public byte[] manifesto() {
                try (InputStream in = new FileInputStream(new File(dir, MANIFESTO))) {
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    copiar(in, out, MAX_MANIFESTO);
                    return out.toByteArray();
                } catch (IOException e) {
                    return null;
                }
            }
            @Override public InputStream abrir(String caminho) throws IOException {
                if (!caminhoValido(caminho)) throw new IOException("caminho inválido");
                return new FileInputStream(new File(dir, caminho));
            }
        };
    }

    /** O que este APK aceita. */
    public static final class Config {
        public final String base;      // termina com "/"
        public final String canal;
        public final String nativo;
        public final String chave;     // chave pública X.509 em base64
        public Config(String base, String canal, String nativo, String chave) {
            this.base = base; this.canal = canal; this.nativo = nativo; this.chave = chave;
        }
        public boolean ligado() {
            return base != null && base.startsWith("https://") && base.endsWith("/")
                && canal != null && !canal.isEmpty() && nativo != null && !nativo.isEmpty() && chave != null && !chave.isEmpty();
        }
    }

    /** Resultado de uma procura. */
    public static final class Resultado {
        public final int build;     // 0 = nada novo
        public final File pasta;    // pasta pronta para a próxima abertura
        public final int baixados;  // arquivos que vieram pela rede
        Resultado(int build, File pasta, int baixados) { this.build = build; this.pasta = pasta; this.baixados = baixados; }
        static final Resultado NADA = new Resultado(0, null, 0);
    }

    /**
     * Procura versão nova e, se houver, monta a pasta {@code raiz/<build>} pronta para usar.
     * @param buildAtual a versão web que vai rodar na próxima abertura (do APK ou baixada)
     * @param bloqueado versão que já falhou ao abrir (não tenta de novo)
     */
    public static Resultado preparar(Config cfg, Rede rede, Fonte atual, File raiz, int buildAtual, int bloqueado) throws IOException {
        if (!cfg.ligado()) return Resultado.NADA;
        byte[] txt = rede.baixar(cfg.base + MANIFESTO, MAX_MANIFESTO);
        byte[] sig = decodificarAssinatura(rede.baixar(cfg.base + ASSINATURA, MAX_ASSINATURA));
        if (!assinaturaOk(txt, sig, cfg.chave)) throw new IOException("assinatura não confere");
        Manifesto m = ler(txt);
        if (!m.canal.equals(cfg.canal)) throw new IOException("canal diferente");
        if (!m.nativo.equals(cfg.nativo)) return Resultado.NADA; // parte nativa mudou: precisa de APK novo
        if (m.build <= buildAtual || m.build == bloqueado) return Resultado.NADA;

        File destino = new File(raiz, Integer.toString(m.build));
        if (completo(destino, txt)) return new Resultado(m.build, destino, 0);
        File tmp = new File(raiz, m.build + ".tmp");
        apagar(tmp);
        apagar(destino);
        if (!tmp.mkdirs()) throw new IOException("sem espaço para a atualização");

        // arquivos da versão atual, por sha, para copiar em vez de baixar
        Map<String, String> locais = new HashMap<>();
        byte[] mAtual = atual == null ? null : atual.manifesto();
        if (mAtual != null) {
            try {
                for (Arquivo a : ler(mAtual).arquivos.values()) locais.put(a.sha, a.caminho);
            } catch (IOException ignorada) { /* sem cópia local: baixa tudo */ }
        }

        int baixados = 0;
        try {
            Set<File> pastas = new HashSet<>();
            for (Arquivo a : m.arquivos.values()) {
                File f = new File(tmp, a.caminho);
                File pai = f.getParentFile();
                if (pai != null && pastas.add(pai) && !pai.isDirectory() && !pai.mkdirs()) throw new IOException("sem espaço");
                String origem = locais.get(a.sha);
                boolean ok = false;
                if (origem != null) {
                    try (InputStream in = atual.abrir(origem)) {
                        ok = gravar(in, f, a);
                    } catch (IOException ignorada) { /* baixa */ }
                }
                if (!ok) {
                    baixar(rede, cfg.base + urlDe(a.caminho), f, a);
                    baixados++;
                }
            }
            try (OutputStream out = new FileOutputStream(new File(tmp, MANIFESTO))) { out.write(txt); }
            if (!tmp.renameTo(destino)) throw new IOException("não deu para concluir");
        } catch (IOException | RuntimeException e) {
            apagar(tmp);
            throw e;
        }
        return new Resultado(m.build, destino, baixados);
    }

    /** Pasta já montada com este mesmo manifesto (ex.: baixou e o app fechou antes de usar). */
    static boolean completo(File dir, byte[] txt) {
        File f = new File(dir, MANIFESTO);
        if (!f.isFile()) return false;
        byte[] ja = pasta(dir).manifesto();
        return ja != null && java.util.Arrays.equals(ja, txt);
    }

    private static boolean gravar(InputStream in, File f, Arquivo a) throws IOException {
        MessageDigest md = sha256();
        long n;
        try (OutputStream out = new java.security.DigestOutputStream(new FileOutputStream(f), md)) {
            n = copiar(in, out, a.tamanho);
        }
        if (n == a.tamanho && hex(md.digest()).equals(a.sha)) return true;
        //noinspection ResultOfMethodCallIgnored
        f.delete();
        return false;
    }

    private static void baixar(Rede rede, String url, File f, Arquivo a) throws IOException {
        MessageDigest md = sha256();
        try (OutputStream out = new java.security.DigestOutputStream(new FileOutputStream(f), md)) {
            rede.baixarPara(url, out, a.tamanho);
        }
        if (f.length() != a.tamanho || !hex(md.digest()).equals(a.sha)) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
            throw new IOException("arquivo não confere: " + a.caminho);
        }
    }

    static String urlDe(String caminho) {
        StringBuilder sb = new StringBuilder();
        for (String s : caminho.split("/")) {
            if (sb.length() > 0) sb.append('/');
            sb.append(s.replace("@", "%40").replace("+", "%2B"));
        }
        return sb.toString();
    }

    static MessageDigest sha256() throws IOException {
        try { return MessageDigest.getInstance("SHA-256"); } catch (Exception e) { throw new IOException(e); }
    }

    static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder(b.length * 2);
        for (byte x : b) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    /** Lê o número da versão a partir do nome da pasta ({@code .../live/215}); 0 se não for uma. */
    public static int buildDaPasta(String caminho) {
        if (caminho == null || caminho.isEmpty()) return 0;
        String nome = new File(caminho).getName();
        return nome.matches("[1-9][0-9]{0,8}") ? Integer.parseInt(nome) : 0;
    }

    public static void apagar(File f) {
        if (f == null || !f.exists()) return;
        File[] fs = f.listFiles();
        if (fs != null) for (File x : fs) apagar(x);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    /** Apaga as pastas de versões que não estão em uso. */
    public static void limparMenos(File raiz, List<String> manter) {
        File[] fs = raiz.listFiles();
        if (fs == null) return;
        List<String> ok = new ArrayList<>();
        for (String m : manter) if (m != null && !m.isEmpty()) ok.add(new File(m).getAbsolutePath());
        for (File f : fs) if (!ok.contains(f.getAbsolutePath())) apagar(f);
    }
}
