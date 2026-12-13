/** Texto do aviso de banimento (motivo e prazo). */
export function textoBanimento(s: { ate: number | null; motivo?: string }): string {
  const prazo = s.ate === null ? 'de forma permanente' : `até ${new Date(s.ate).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`;
  return `Sua conta está banida ${prazo}.${s.motivo ? ` Motivo: ${s.motivo.replace(/[.\s]+$/, '')}.` : ''} Fila online, chat e rankings ficam bloqueados.`;
}
