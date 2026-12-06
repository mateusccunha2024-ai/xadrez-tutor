import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Icone } from '../../ui';
import { FRASES, MAX_TEXTO } from '../../online/protocol';
import type { MsgChat } from '../../online/chatJogo';
import type { ModoChat } from '../../online/prefsChat';
import type { Figurinha } from '../../figurinhas/logica';
import PickerFigurinhas from '../../figurinhas/Picker';

interface Props {
  msgs: MsgChat[];
  modo: ModoChat;
  /** Minha idade (13+) neste aparelho: null = ainda não respondi. */
  idade?: boolean | null;
  onIdade?(maior13: boolean): void;
  onFrase(id: string): void;
  onTexto(t: string): void;
  onFigurinha(f: Figurinha): void;
}

/** Chat abaixo do tabuleiro: texto livre (os dois 13+), figurinhas (amigos 13+) e, para os demais, um botão compacto "Frases". */
export default function ChatPartida({ msgs, modo, idade = null, onIdade, onFrase, onTexto, onFigurinha }: Props) {
  const [t, setT] = useState('');
  const [painel, setPainel] = useState<'frases' | 'fig' | null>(null);
  const lista = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = lista.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs.length]);

  if (!modo.ver) {
    return (
      <section class="on__sec on__chat" aria-label="Chat da partida">
        <h2 class="on__h2">Chat</h2>
        <p class="on__note">Chat com desconhecidos desligado (Perfil, Geral). Amigos continuam podendo conversar.</p>
      </section>
    );
  }
  function mandar(e: Event) {
    e.preventDefault();
    const v = t.trim();
    if (!v) return;
    onTexto(v);
    setT('');
  }
  const alterna = (p: 'frases' | 'fig') => setPainel(painel === p ? null : p);

  return (
    <section class="on__sec on__chat" aria-label="Chat da partida">
      <h2 class="on__h2">Chat</h2>
      <ol class="on__chatlista" ref={lista} aria-live="polite">
        {msgs.length === 0 && <li class="on__note">Nenhuma mensagem ainda.</li>}
        {msgs.map((m, i) => (
          <li key={i} class={`on__chatmsg${m.meu ? ' on__chatmsg--meu' : ''}`}>
            <b>{m.meu ? 'Você' : m.quem}</b>{' '}
            {m.img ? <img class="on__sticker" src={m.img} alt="Figurinha" width={120} height={120} loading="lazy" /> : m.texto}
          </li>
        ))}
      </ol>
      {painel === 'frases' && (
        <div class="on__chatfrases" role="group" aria-label="Frases prontas">
          {FRASES.map((f) => (<Button key={f.id} size="sm" variant="ghost" onClick={() => { onFrase(f.id); setPainel(null); }}>{f.texto}</Button>))}
        </div>
      )}
      {painel === 'fig' && <PickerFigurinhas onEscolher={(f) => { onFigurinha(f); setPainel(null); }} onFechar={() => setPainel(null)} />}
      <form class="on__chatform" onSubmit={mandar}>
        {modo.frases && <Button size="sm" variant="secondary" aria-label="Frases prontas" onClick={() => alterna('frases')}>Frases</Button>}
        {modo.figurinhas && <Button size="sm" variant="secondary" aria-label="Figurinhas" onClick={() => alterna('fig')}><Icone de="image" size={18} /></Button>}
        {modo.campo && (
          <>
            <input class="on__chatinput" value={t} maxLength={MAX_TEXTO} placeholder="Escreva uma mensagem…" aria-label="Mensagem" autoComplete="off" onInput={(e) => setT((e.target as HTMLInputElement).value)} />
            <Button type="submit" size="sm" disabled={!t.trim()}>Enviar</Button>
          </>
        )}
      </form>
      {!modo.campo && idade === null && onIdade && (
        <div class="on__chatidade" role="group" aria-label="Liberar chat escrito">
          <p class="on__note">Para escrever mensagens, confirme: você tem 13 anos ou mais?</p>
          <div class="on__row">
            <Button size="sm" onClick={() => onIdade(true)}>Sim, tenho 13+</Button>
            <Button size="sm" variant="ghost" onClick={() => onIdade(false)}>Não</Button>
          </div>
        </div>
      )}
      {!modo.campo && idade === true && <p class="on__note">O chat escrito libera quando o adversário também confirmar ter 13 anos ou mais. Até lá, use as frases.</p>}
      {!modo.campo && idade === false && <p class="on__note">Para sua segurança, você usa só frases prontas.</p>}
      {modo.campo && !modo.figurinhas && <p class="on__note">Figurinhas só entre amigos (13+).</p>}
    </section>
  );
}
