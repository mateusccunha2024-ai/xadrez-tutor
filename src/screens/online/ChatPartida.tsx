import { useEffect, useRef, useState } from 'preact/hooks';
import { Button } from '../../ui';
import { FRASES, MAX_TEXTO } from '../../online/protocol';
import type { MsgChat } from '../../online/chatJogo';

interface Props {
  msgs: MsgChat[];
  textoLivre: boolean;
  onFrase(id: string): void;
  onTexto(t: string): void;
}

/** Chat dentro da partida: histórico com o apelido online, frases prontas e (entre amigos 13+) texto livre. */
export default function ChatPartida({ msgs, textoLivre, onFrase, onTexto }: Props) {
  const [t, setT] = useState('');
  const lista = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = lista.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs.length]);

  function mandar(e: Event) {
    e.preventDefault();
    const v = t.trim();
    if (!v) return;
    onTexto(v);
    setT('');
  }

  return (
    <section class="on__sec on__chat" aria-label="Chat da partida">
      <h2 class="on__h2">Chat</h2>
      <ol class="on__chatlista" ref={lista} aria-live="polite">
        {msgs.length === 0 && <li class="on__note">Nenhuma mensagem ainda.</li>}
        {msgs.map((m, i) => (
          <li key={i} class={`on__chatmsg${m.meu ? ' on__chatmsg--meu' : ''}`}>
            <b>{m.meu ? 'Você' : m.quem}</b> {m.texto}
          </li>
        ))}
      </ol>
      {textoLivre && (
        <form class="on__chatform" onSubmit={mandar}>
          <input class="on__chatinput" value={t} maxLength={MAX_TEXTO} placeholder="Escreva para o seu amigo…" aria-label="Mensagem" autoComplete="off" onInput={(e) => setT((e.target as HTMLInputElement).value)} />
          <Button type="submit" size="sm" disabled={!t.trim()}>Enviar</Button>
        </form>
      )}
      <div class="on__chatfrases" role="group" aria-label="Frases prontas">
        {FRASES.map((f) => (<Button key={f.id} size="sm" variant="ghost" onClick={() => onFrase(f.id)}>{f.texto}</Button>))}
      </div>
      {!textoLivre && <p class="on__note">Nesta partida, só frases prontas. Escrever à vontade só em partidas entre amigos (13+).</p>}
    </section>
  );
}
