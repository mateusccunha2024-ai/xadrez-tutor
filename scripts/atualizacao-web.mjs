// Atualização da parte web sem APK novo: ferramentas do CI (veja android/.../PacoteWeb.java).
//
//   node scripts/atualizacao-web.mjs nativo                       -> imprime o id da parte nativa
//   node scripts/atualizacao-web.mjs manifesto <pasta> <build> <canal> <nativo>
//                                                                  -> grava <pasta>/live.txt
//
// O id nativo muda quando muda algo que só um APK novo entrega (código Android, plugins, Capacitor, Firebase).
// Enquanto ele for o mesmo, a versão nova chega pela atualização web; se mudar, o app avisa do APK novo.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CABECALHO = 'metchess-live 1';
const SEGMENTO = /^[A-Za-z0-9_@+-][A-Za-z0-9._@+-]*$/;
// O empacotador do Android não põe estes no APK, e estes nomes a Cloudflare Pages trata como configuração.
const FORA = new Set(['live.txt', 'live.sig', '_headers', '_redirects', '_routes.json', '_worker.js', 'thumbs.db', 'picasa.ini', 'CVS']);

/** Caminho que o app aceita (mesma regra do PacoteWeb.caminhoValido). */
export function caminhoValido(c) {
  return typeof c === 'string' && c.length > 0 && c.length <= 300 && c.split('/').every((s) => SEGMENTO.test(s))
    && c !== 'live.txt' && c !== 'live.sig';
}

function ignorado(nome) {
  return nome.startsWith('.') || FORA.has(nome) || nome.endsWith('~') || nome.endsWith('.scc');
}

/** Lista os arquivos da pasta (caminhos com "/"), na ordem. */
export function listar(dir, base = '') {
  const out = [];
  for (const nome of readdirSync(join(dir, base)).sort()) {
    if (ignorado(nome)) continue;
    const rel = base ? `${base}/${nome}` : nome;
    const st = statSync(join(dir, rel));
    if (st.isDirectory()) out.push(...listar(dir, rel));
    else if (st.isFile()) out.push(rel);
  }
  return out;
}

/** Texto do manifesto live.txt da pasta. */
export function montarManifesto(dir, build, canal, nativo) {
  if (!/^[1-9]\d{0,8}$/.test(String(build))) throw new Error(`build inválido: ${build}`);
  if (!/^[a-z]{1,16}$/.test(canal)) throw new Error(`canal inválido: ${canal}`);
  if (!/^[0-9a-f]{16,64}$/.test(nativo)) throw new Error(`id nativo inválido: ${nativo}`);
  const linhas = [CABECALHO, `build ${build}`, `canal ${canal}`, `nativo ${nativo}`];
  const arquivos = listar(dir);
  if (!arquivos.includes('index.html')) throw new Error('pasta sem index.html');
  for (const rel of arquivos) {
    if (!caminhoValido(rel)) throw new Error(`nome de arquivo que o app não aceita: ${rel}`);
    const dados = readFileSync(join(dir, rel));
    linhas.push(`arquivo ${createHash('sha256').update(dados).digest('hex')} ${dados.length} ${rel}`);
  }
  return linhas.join('\n') + '\n';
}

/** Pacotes do node_modules que trazem código nativo (pasta android/ ou plugin Cordova). */
function pacotesNativos(raiz) {
  const nm = join(raiz, 'node_modules');
  if (!existsSync(nm)) return [];
  const out = [];
  const ver = (dir, nome) => {
    if (!existsSync(join(dir, 'android')) && !existsSync(join(dir, 'plugin.xml'))) return;
    try { out.push(`${nome}@${JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version}`); } catch { /* sem package.json */ }
  };
  for (const nome of readdirSync(nm).sort()) {
    if (nome.startsWith('.')) continue;
    if (nome.startsWith('@')) {
      for (const sub of readdirSync(join(nm, nome)).sort()) ver(join(nm, nome, sub), `${nome}/${sub}`);
    } else ver(join(nm, nome), nome);
  }
  return out;
}

/** Id da parte nativa: arquivos do android/ que estão no git, config do Capacitor, plugins nativos e Firebase. */
export function idNativo(raiz = '.', extras = {}) {
  const h = createHash('sha256');
  const rastreados = execFileSync('git', ['ls-files', '-z', 'android', 'capacitor.config.json'], { cwd: raiz })
    .toString().split('\0').filter(Boolean).sort();
  for (const f of rastreados) {
    h.update(`arquivo ${f}\n`);
    h.update(readFileSync(join(raiz, f)));
  }
  for (const p of pacotesNativos(raiz)) h.update(`pacote ${p}\n`);
  for (const k of Object.keys(extras).sort()) h.update(`extra ${k}=${extras[k]}\n`);
  return h.digest('hex').slice(0, 32);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === 'nativo') {
    console.log(idNativo('.', { fcm: process.env.FCM ? '1' : '0' }));
  } else if (cmd === 'manifesto') {
    const [dir, build, canal, nativo] = a;
    writeFileSync(join(dir, 'live.txt'), montarManifesto(dir, build, canal, nativo));
  } else {
    console.error('uso: atualizacao-web.mjs nativo | manifesto <pasta> <build> <canal> <nativo>');
    process.exit(2);
  }
}
