package com.cunhac.xadreztutor;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.Signature;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.Before;
import org.junit.Test;

/** Testes da atualização web (Java puro: roda com ./gradlew test). */
public class PacoteWebTest {
    private static final String BASE = "https://app-github.metchess.pages.dev/";
    private static final String NATIVO = "0123456789abcdef0123456789abcdef";
    private KeyPair chave;
    private File raiz;

    @Before public void preparar() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        chave = g.generateKeyPair();
        raiz = Files.createTempDirectory("pacote").toFile();
    }

    private String chavePublica() { return Base64.getEncoder().encodeToString(chave.getPublic().getEncoded()); }

    private PacoteWeb.Config cfg() { return new PacoteWeb.Config(BASE, "github", NATIVO, chavePublica()); }

    private static String sha(byte[] b) throws Exception {
        return PacoteWeb.hex(MessageDigest.getInstance("SHA-256").digest(b));
    }

    private static byte[] b(String s) { return s.getBytes(StandardCharsets.UTF_8); }

    private static String manifesto(int build, String canal, String nativo, Map<String, byte[]> arquivos) throws Exception {
        StringBuilder sb = new StringBuilder(PacoteWeb.CABECALHO + "\nbuild " + build + "\ncanal " + canal + "\nnativo " + nativo + "\n");
        for (Map.Entry<String, byte[]> e : arquivos.entrySet())
            sb.append("arquivo ").append(sha(e.getValue())).append(' ').append(e.getValue().length).append(' ').append(e.getKey()).append('\n');
        return sb.toString();
    }

    private byte[] assinar(byte[] dados) throws Exception {
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initSign(chave.getPrivate());
        s.update(dados);
        return b(Base64.getEncoder().encodeToString(s.sign()) + "\n");
    }

    /** Rede de mentira: mapa url -> conteúdo; anota o que foi baixado. */
    static final class RedeFalsa implements PacoteWeb.Rede {
        final Map<String, byte[]> urls = new HashMap<>();
        final List<String> baixados = new ArrayList<>();
        @Override public byte[] baixar(String url, long max) throws IOException {
            byte[] d = urls.get(url);
            if (d == null) throw new IOException("404 " + url);
            if (d.length > max) throw new IOException("grande");
            return d;
        }
        @Override public void baixarPara(String url, OutputStream out, long max) throws IOException {
            baixados.add(url);
            byte[] d = baixar(url, max);
            out.write(d);
        }
    }

    private RedeFalsa publicar(int build, Map<String, byte[]> arquivos) throws Exception {
        RedeFalsa r = new RedeFalsa();
        byte[] m = b(manifesto(build, "github", NATIVO, arquivos));
        r.urls.put(BASE + "live.txt", m);
        r.urls.put(BASE + "live.sig", assinar(m));
        for (Map.Entry<String, byte[]> e : arquivos.entrySet()) r.urls.put(BASE + PacoteWeb.urlDe(e.getKey()), e.getValue());
        return r;
    }

    private File pastaCom(int build, Map<String, byte[]> arquivos) throws Exception {
        File d = new File(raiz, Integer.toString(build));
        for (Map.Entry<String, byte[]> e : arquivos.entrySet()) {
            File f = new File(d, e.getKey());
            f.getParentFile().mkdirs();
            try (OutputStream o = new FileOutputStream(f)) { o.write(e.getValue()); }
        }
        try (OutputStream o = new FileOutputStream(new File(d, PacoteWeb.MANIFESTO))) { o.write(b(manifesto(build, "github", NATIVO, arquivos))); }
        return d;
    }

    private static Map<String, byte[]> arquivos(String... pares) {
        Map<String, byte[]> m = new LinkedHashMap<>();
        for (int i = 0; i < pares.length; i += 2) m.put(pares[i], b(pares[i + 1]));
        return m;
    }

    @Test public void caminhos() {
        assertTrue(PacoteWeb.caminhoValido("index.html"));
        assertTrue(PacoteWeb.caminhoValido("assets/index-CcmX_UmQ.js"));
        assertTrue(PacoteWeb.caminhoValido("node_modules/@fontsource/a+b.woff2"));
        assertFalse(PacoteWeb.caminhoValido("../fora"));
        assertFalse(PacoteWeb.caminhoValido("a/../b"));
        assertFalse(PacoteWeb.caminhoValido("/abs"));
        assertFalse(PacoteWeb.caminhoValido("a//b"));
        assertFalse(PacoteWeb.caminhoValido(".env"));
        assertFalse(PacoteWeb.caminhoValido("a/.oculto"));
        assertFalse(PacoteWeb.caminhoValido("com espaco.js"));
        assertFalse(PacoteWeb.caminhoValido("live.txt"));
        assertFalse(PacoteWeb.caminhoValido("a\\b"));
    }

    @Test public void lerManifesto() throws Exception {
        PacoteWeb.Manifesto m = PacoteWeb.ler(b(manifesto(7, "github", NATIVO, arquivos("index.html", "<h1>", "a/b.js", "x"))));
        assertEquals(7, m.build);
        assertEquals("github", m.canal);
        assertEquals(2, m.arquivos.size());
        String bom = manifesto(7, "github", NATIVO, arquivos("index.html", "<h1>"));
        for (String ruim : new String[] {
            bom.replace(PacoteWeb.CABECALHO, "outro 1"),
            bom.replace("build 7", "build -1"),
            bom.replace("build 7", "build 7\nbuild 8"),
            bom.replace("nativo " + NATIVO, "nativo XYZ"),
            bom + "arquivo " + sha(b("a")) + " 1 ../fora\n",
            bom + "linha estranha\n",
            bom + "\n\n",
            manifesto(7, "github", NATIVO, arquivos("outro.html", "x")),          // sem index.html
            manifesto(7, "github", NATIVO, arquivos("index.html", "x", "a", "1", "a/b", "2")), // arquivo e pasta com o mesmo nome
        }) {
            try { PacoteWeb.ler(b(ruim)); fail("devia recusar: " + ruim); } catch (IOException esperado) { /* ok */ }
        }
    }

    @Test public void assinatura() throws Exception {
        byte[] m = b(manifesto(7, "github", NATIVO, arquivos("index.html", "x")));
        byte[] sig = PacoteWeb.decodificarAssinatura(assinar(m));
        assertTrue(PacoteWeb.assinaturaOk(m, sig, chavePublica()));
        byte[] mexido = b(new String(m, StandardCharsets.UTF_8).replace("build 7", "build 8"));
        assertFalse(PacoteWeb.assinaturaOk(mexido, sig, chavePublica()));
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        String outra = Base64.getEncoder().encodeToString(g.generateKeyPair().getPublic().getEncoded());
        assertFalse(PacoteWeb.assinaturaOk(m, sig, outra));
        assertFalse(PacoteWeb.assinaturaOk(m, sig, ""));
        assertNull(PacoteWeb.decodificarAssinatura(b("não é base64!")));
    }

    @Test public void baixaSoOQueMudou() throws Exception {
        File atual = pastaCom(10, arquivos("index.html", "v10", "assets/motor.wasm", "pesado", "img/peca.svg", "peca"));
        RedeFalsa rede = publicar(11, arquivos("index.html", "v11", "assets/motor.wasm", "pesado", "img/peca.svg", "peca", "novo.js", "n"));
        PacoteWeb.Resultado r = PacoteWeb.preparar(cfg(), rede, PacoteWeb.pasta(atual), raiz, 10, 0);
        assertEquals(11, r.build);
        assertEquals(2, r.baixados);
        assertEquals(new File(raiz, "11").getAbsolutePath(), r.pasta.getAbsolutePath());
        assertArrayEquals(b("v11"), Files.readAllBytes(new File(r.pasta, "index.html").toPath()));
        assertArrayEquals(b("pesado"), Files.readAllBytes(new File(r.pasta, "assets/motor.wasm").toPath()));
        assertTrue(new File(r.pasta, PacoteWeb.MANIFESTO).isFile());
        assertFalse(rede.baixados.contains(BASE + "assets/motor.wasm"));
        assertFalse(new File(raiz, "11.tmp").exists());
        // procurar de novo: já está pronta, não baixa nada
        PacoteWeb.Resultado deNovo = PacoteWeb.preparar(cfg(), rede, PacoteWeb.pasta(atual), raiz, 10, 0);
        assertEquals(11, deNovo.build);
        assertEquals(0, deNovo.baixados);
    }

    @Test public void ignoraVersaoVelhaBloqueadaOuNativaDiferente() throws Exception {
        File atual = pastaCom(10, arquivos("index.html", "v10"));
        assertEquals(0, PacoteWeb.preparar(cfg(), publicar(10, arquivos("index.html", "v10")), PacoteWeb.pasta(atual), raiz, 10, 0).build);
        assertEquals(0, PacoteWeb.preparar(cfg(), publicar(11, arquivos("index.html", "v11")), PacoteWeb.pasta(atual), raiz, 10, 11).build);
        PacoteWeb.Config outroNativo = new PacoteWeb.Config(BASE, "github", "ffffffffffffffff", chavePublica());
        assertEquals(0, PacoteWeb.preparar(outroNativo, publicar(11, arquivos("index.html", "v11")), PacoteWeb.pasta(atual), raiz, 10, 0).build);
        assertFalse(new File(raiz, "11").exists());
    }

    @Test public void recusaAssinaturaRuimOuCanalErrado() throws Exception {
        File atual = pastaCom(10, arquivos("index.html", "v10"));
        RedeFalsa rede = publicar(11, arquivos("index.html", "v11"));
        rede.urls.put(BASE + "live.sig", b(Base64.getEncoder().encodeToString(new byte[256])));
        try { PacoteWeb.preparar(cfg(), rede, PacoteWeb.pasta(atual), raiz, 10, 0); fail(); } catch (IOException esperado) { /* ok */ }
        PacoteWeb.Config play = new PacoteWeb.Config(BASE, "play", NATIVO, chavePublica());
        try { PacoteWeb.preparar(play, publicar(11, arquivos("index.html", "v11")), PacoteWeb.pasta(atual), raiz, 10, 0); fail(); } catch (IOException esperado) { /* ok */ }
        assertFalse(new File(raiz, "11").exists());
    }

    @Test public void arquivoTrocadoNoCaminhoDerrubaTudo() throws Exception {
        File atual = pastaCom(10, arquivos("index.html", "v10"));
        RedeFalsa rede = publicar(11, arquivos("index.html", "v11", "a.js", "bom"));
        rede.urls.put(BASE + "a.js", b("mau"));
        try { PacoteWeb.preparar(cfg(), rede, PacoteWeb.pasta(atual), raiz, 10, 0); fail(); } catch (IOException esperado) { /* ok */ }
        assertFalse(new File(raiz, "11").exists());
        assertFalse(new File(raiz, "11.tmp").exists());
    }

    @Test public void copiaLocalEstragadaVaiPelaRede() throws Exception {
        File atual = pastaCom(10, arquivos("index.html", "v10", "a.js", "igual"));
        try (OutputStream o = new FileOutputStream(new File(atual, "a.js"))) { o.write(b("estragado")); }
        RedeFalsa rede = publicar(11, arquivos("index.html", "v11", "a.js", "igual"));
        PacoteWeb.Resultado r = PacoteWeb.preparar(cfg(), rede, PacoteWeb.pasta(atual), raiz, 10, 0);
        assertEquals(2, r.baixados);
        assertArrayEquals(b("igual"), Files.readAllBytes(new File(r.pasta, "a.js").toPath()));
    }

    @Test public void semVersaoAtualBaixaTudo() throws Exception {
        PacoteWeb.Fonte vazia = new PacoteWeb.Fonte() {
            @Override public byte[] manifesto() { return null; }
            @Override public InputStream abrir(String c) { return new ByteArrayInputStream(new byte[0]); }
        };
        PacoteWeb.Resultado r = PacoteWeb.preparar(cfg(), publicar(11, arquivos("index.html", "v11", "b.css", "c")), vazia, raiz, 10, 0);
        assertEquals(2, r.baixados);
    }

    @Test public void desligadoSemConfig() throws Exception {
        PacoteWeb.Config off = new PacoteWeb.Config("", "github", NATIVO, chavePublica());
        assertFalse(off.ligado());
        assertEquals(0, PacoteWeb.preparar(off, new RedeFalsa(), null, raiz, 10, 0).build);
    }

    @Test public void buildDaPasta() {
        assertEquals(215, PacoteWeb.buildDaPasta("/data/files/web/215"));
        assertEquals(0, PacoteWeb.buildDaPasta("/data/files/web/215.tmp"));
        assertEquals(0, PacoteWeb.buildDaPasta(""));
    }

    @Test public void redeSoHttpsNoMesmoHost() throws Exception {
        try { new PacoteWeb.RedeHttp("http://app-github.metchess.pages.dev/"); fail(); } catch (IOException esperado) { /* ok */ }
        PacoteWeb.RedeHttp r = new PacoteWeb.RedeHttp(BASE);
        try { r.baixar("https://outro.example/live.txt", 10); fail(); } catch (IOException esperado) { /* ok */ }
    }
}
