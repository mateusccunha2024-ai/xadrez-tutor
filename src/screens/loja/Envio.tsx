// Enviar moedas: manda moedas ganhas jogando para outro jogador pelo apelido, com uma frase pronta.
// O servidor confere tudo (idade, limites, taxa) e conduz o envio; o app só mostra a conta antes de confirmar.
// Cada confirmação tem um código próprio: se a conexão cair e o pedido for repetido, ninguém paga duas vezes.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Card, Modal, Skeleton, dispararConfete } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import {
  FRASES_APP, chegaNoEnvio, economia, normalizarEnvio, novoIdEnvio, podeEnviarAte, taxaDoEnvio, temConta,
  type AlvoEnvioSrv, type EnvioPainelSrv, type EnvioSrv, type FraseEnvioSrv,
} from '../../online/economia';
import { guardarPosse } from '../../online/posse';
import { somCompra } from '../../platform/sound';

const dataHora = (ms: number) => {
  const d = new Date(ms);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
};
const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Texto de cada comprovante, do ponto de vista de quem lê. */
export function textoEnvio(e: EnvioSrv): string {
  if (e.enviado) {
    if (e.estado === 'estornado') return `O envio de ${fmt(e.valor)} moedas para ${e.apelido} não deu certo e as moedas voltaram para você.`;
    if (e.estado === 'feito') return `Você enviou ${fmt(e.valor)} moedas para ${e.apelido}; chegaram ${fmt(e.liquido)}.`;
    return `Enviando ${fmt(e.valor)} moedas para ${e.apelido}.`;
  }
  return `${e.apelido} enviou ${fmt(e.liquido)} moedas para você.`;
}

/** Mensagem de erro do valor digitado, ou null quando dá para enviar. */
export function erroValor(valor: number, p: Pick<EnvioPainelSrv, 'disponivel' | 'enviadoHoje' | 'enviadoSemana' | 'regras'>): string | null {
  if (!Number.isInteger(valor) || valor <= 0) return 'Digite quantas moedas quer enviar.';
  if (valor < p.regras.minimo) return `O mínimo por envio é ${fmt(p.regras.minimo)} moedas.`;
  const max = podeEnviarAte(p);
  if (valor > max) return max > 0 ? `Agora você pode enviar até ${fmt(max)} moedas.` : 'Você não tem moedas para enviar agora.';
  return null;
}

export default function Envio({ avisar }: { avisar: (t: string) => void }) {
  const [p, setP] = useState<EnvioPainelSrv | null>(null);
  const [carregando, setCarregando] = useState(temConta());
  const [apelido, setApelido] = useState('');
  const [alvo, setAlvo] = useState<AlvoEnvioSrv | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erroAlvo, setErroAlvo] = useState('');
  const [valorTxt, setValorTxt] = useState('');
  const [frase, setFrase] = useState<FraseEnvioSrv>('presente');
  const [conf, setConf] = useState<{ id: string; valor: number } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const vivo = useRef(true);

  const carregar = async () => {
    const token = lerConta()?.token;
    if (!temConta() || !token) { setCarregando(false); return; }
    setCarregando(true);
    try {
      const r = normalizarEnvio(await economia.envio(token));
      if (vivo.current) setP(r);
    } catch {
      if (vivo.current) setP(null);
    }
    if (vivo.current) setCarregando(false);
  };
  useEffect(() => { vivo.current = true; void carregar(); return () => { vivo.current = false; }; }, []);

  const buscar = async () => {
    const token = lerConta()?.token;
    const nome = apelido.trim();
    if (!token || !nome || buscando) return;
    setBuscando(true); setAlvo(null); setErroAlvo('');
    try {
      const r = await economia.alvoEnvio(token, nome);
      if (vivo.current) setAlvo(r);
    } catch (e) {
      if (vivo.current) setErroAlvo(e instanceof ApiError && e.status === 404 ? 'Não achamos ninguém com esse apelido.' : e instanceof ApiError && e.codigo ? e.message : 'Não deu para procurar agora. Tente de novo daqui a pouco.');
    } finally {
      if (vivo.current) setBuscando(false);
    }
  };

  const enviar = async () => {
    const token = lerConta()?.token;
    if (!token || !conf || !alvo || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.enviarMoedas(token, alvo.apelido, conf.valor, frase, conf.id);
      if (typeof r.saldo === 'number') guardarPosse({ moedas: r.saldo });
      if (!vivo.current) return;
      if (r.pendente) {
        avisar(`Seu envio para ${alvo.apelido} está sendo concluído. Confira os comprovantes daqui a pouco; se não der certo, as moedas voltam para você.`);
      } else {
        avisar(`Pronto! ${fmt(r.liquido ?? chegaNoEnvio(conf.valor, p?.regras.taxaPct ?? 0))} moedas chegaram para ${alvo.apelido}.`);
        somCompra(); dispararConfete({ quantidade: 18 });
      }
      setConf(null); setValorTxt('');
    } catch (e) {
      // Erro de verdade: o servidor recusou e nada saiu da sua conta. A janela continua aberta com o mesmo código,
      // então tentar de novo depois de uma queda de conexão não paga duas vezes.
      const recusado = e instanceof ApiError && e.status >= 400 && e.status < 500 && !!e.codigo;
      if (vivo.current) avisar(recusado ? `${(e as ApiError).message} Nenhuma moeda saiu da sua conta.` : 'Não deu para confirmar agora. Tente de novo: o envio não é cobrado duas vezes.');
      if (recusado && vivo.current) setConf(null);
    } finally {
      if (vivo.current) { setOcupado(false); void carregar(); }
    }
  };

  if (!temConta()) return null;
  if (carregando && !p) return <Skeleton height="120px" label="Carregando o envio de moedas" />;
  if (!p || !p.aberto) return null;

  const r = p.regras;
  const valor = Number(valorTxt);
  const erro = valorTxt ? erroValor(valor, p) : null;
  const max = podeEnviarAte(p);
  const taxa = erro || !valorTxt ? 0 : taxaDoEnvio(valor, r.taxaPct);
  const chega = erro || !valorTxt ? 0 : chegaNoEnvio(valor, r.taxaPct);
  const pronto = p.podeUsar && !!alvo?.pode && !!valorTxt && !erro;

  return (
    <Card title="Enviar moedas">
      <p class="lj-nota">Mande moedas ganhas jogando para outro jogador. Moedas compradas na loja não podem ser enviadas.</p>
      {!p.podeUsar ? (
        <p class="lj-msg" role="status">{p.mensagem ?? 'O envio de moedas ainda não está liberado para você.'} Para enviar: 13 anos ou mais, nível {r.nivelMin}, conta com {r.diasMin} dias{r.partidasMin ? `, ${r.partidasMin} partidas online` : ''}{r.exigeEmail ? ' e e-mail cadastrado' : ''}.</p>
      ) : (
        <>
          <p class="lj-tr__fichas"><b>Você pode enviar até {fmt(max)} moedas agora.</b> <small>Hoje: {fmt(p.enviadoHoje)} de {fmt(r.porDia)}. Semana: {fmt(p.enviadoSemana)} de {fmt(r.porSemana)}.{p.travadas > 0 ? ` ${fmt(p.travadas)} moedas recebidas há pouco ficam ${r.travaH} horas sem poder ser enviadas.` : ''}</small></p>

          <form class="lj-en__busca" onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
            <label class="lj-mc__preco">
              Apelido de quem recebe
              <input value={apelido} maxLength={24} autoComplete="off" onInput={(e) => { setApelido((e.target as HTMLInputElement).value); setAlvo(null); setErroAlvo(''); }} />
            </label>
            <Button type="submit" variant="ghost" disabled={!apelido.trim() || buscando}>{buscando ? 'Procurando…' : 'Procurar'}</Button>
          </form>
          {erroAlvo && <p class="lj-msg" role="status">{erroAlvo}</p>}
          {alvo && (
            <div class="lj-mc__meu lj-en__alvo">
              <span class="lj-mc__meu-txt">
                <b>{alvo.apelido}</b>
                <small>Nível {alvo.nivel}{alvo.amigo ? ' · Seu amigo' : ' · Não está nos seus amigos'}</small>
              </span>
              {!alvo.pode && <small class="lj-en__nao">{alvo.mensagem ?? 'Esse jogador não pode receber moedas.'}</small>}
            </div>
          )}

          {alvo?.pode && (
            <>
              <label class="lj-mc__preco">
                Quantas moedas
                <input inputMode="numeric" value={valorTxt} aria-invalid={erro ? 'true' : 'false'} onInput={(e) => setValorTxt((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 7))} />
              </label>
              {erro ? <p class="lj-msg" role="status">{erro}</p> : valorTxt && <p class="lj-nota" role="status">Taxa de {r.taxaPct}%: {fmt(taxa)} {taxa === 1 ? 'moeda' : 'moedas'}. Chegam {fmt(chega)} para {alvo.apelido}.</p>}
              <div class="lj-mc__filtros" role="group" aria-label="Mensagem junto com as moedas">
                {FRASES_APP.map((f) => (
                  <button key={f} type="button" class={`lj-mc__chip${frase === f ? ' lj-mc__chip--on' : ''}`} aria-pressed={frase === f} onClick={() => setFrase(f)}>{p.frases[f]}</button>
                ))}
              </div>
              <Button disabled={!pronto || ocupado} onClick={() => setConf({ id: novoIdEnvio(), valor })}>Revisar envio</Button>
            </>
          )}
        </>
      )}

      {p.envios.length > 0 && (
        <section class="lj-mc__meus" aria-label="Comprovantes">
          <h3 class="lj-mc__titulo">Comprovantes</h3>
          <ul>
            {p.envios.map((e) => (
              <li key={e.id} class="lj-mc__meu">
                <span class="lj-mc__meu-txt">
                  {textoEnvio(e)}
                  <small>{p.frases[e.msg]} · {dataHora(e.em)}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p class="lj-nota">Mínimo de {fmt(r.minimo)} moedas. Limite de {fmt(r.porDia)} por dia e {fmt(r.porSemana)} por semana; cada jogador recebe até {fmt(r.recebeDia)} por dia. Um envio não pode ser desfeito, então confira o apelido.</p>

      {conf && alvo && (
        <Modal title={`Enviar para ${alvo.apelido}?`} onClose={() => { if (!ocupado) setConf(null); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setConf(null)}>Voltar</Button>
            <Button disabled={ocupado} onClick={() => void enviar()}>{ocupado ? 'Enviando…' : `Enviar ${fmt(conf.valor)} moedas`}</Button>
          </>}>
          <div class="lj-conf">
            <p>Saem <b>{fmt(conf.valor)} moedas</b> da sua conta e chegam <b>{fmt(chegaNoEnvio(conf.valor, r.taxaPct))}</b> para {alvo.apelido}.</p>
            <p>Mensagem: {p.frases[frase]}</p>
            {!alvo.amigo && <p class="lj-nota lj-nota--aviso">{alvo.apelido} não está nos seus amigos. Confira se é a pessoa certa: o envio não pode ser desfeito.</p>}
          </div>
        </Modal>
      )}
    </Card>
  );
}
