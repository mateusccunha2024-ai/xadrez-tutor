import { describe, expect, it } from 'vitest';
import { FRASES, REMINDER_ID, aplicarCom, fraseDoDia, type NotifApi } from './reminder';

function fake(perm: string, depois = perm) {
  const calls: string[] = [];
  let sched: any = null;
  const api: NotifApi = {
    checkPermissions: async () => ({ display: perm }),
    requestPermissions: async () => { calls.push('req'); return { display: depois }; },
    cancel: async () => { calls.push('cancel'); },
    schedule: async (o) => { calls.push('schedule'); sched = o; },
  };
  return { api, calls, sched: () => sched };
}
const L = { ativo: true, hora: 8, minuto: 30 };

describe('lembrete', () => {
  it('frase é determinística por dia e vem da lista', () => {
    const d = new Date(2026, 0, 5);
    expect(fraseDoDia(d)).toBe(fraseDoDia(new Date(2026, 0, 5, 22)));
    expect(FRASES).toContain(fraseDoDia(d));
    expect(FRASES.length).toBeGreaterThanOrEqual(8);
  });
  it('agenda diário com id fixo', async () => {
    const f = fake('granted');
    expect(await aplicarCom(f.api, L, true)).toBe('ativo');
    const n = f.sched().notifications[0];
    expect(n.id).toBe(REMINDER_ID);
    expect(n.title).toBe('Clever Hans');
    expect(n.schedule.on).toEqual({ hour: 8, minute: 30 });
    expect(n.schedule.every).toBeUndefined();
  });
  it('pede permissão e respeita negativa', async () => {
    const f = fake('prompt', 'denied');
    expect(await aplicarCom(f.api, L, true)).toBe('negado');
    expect(f.calls).not.toContain('schedule');
  });
  it('sem pedir permissão (abertura do app) não pergunta', async () => {
    const f = fake('prompt', 'granted');
    expect(await aplicarCom(f.api, L, false)).toBe('negado');
    expect(f.calls).not.toContain('req');
  });
  it('desligar cancela', async () => {
    const f = fake('granted');
    expect(await aplicarCom(f.api, { ...L, ativo: false }, true)).toBe('desligado');
    expect(f.calls).toEqual(['cancel']);
  });
});

import { aplicarNativo } from './reminder';
describe('lembrete nativo (Android)', () => {
  const l = { ativo: true, hora: 19, minuto: 30 };
  it('com permissão: agenda no alarme nativo', async () => {
    const feitos: unknown[] = [];
    expect(await aplicarNativo(l, async () => 'sim', async (x) => { feitos.push(x); })).toBe('ativo');
    expect(feitos).toEqual([l]);
  });
  it('sem permissão: cancela e avisa', async () => {
    const feitos: { ativo: boolean }[] = [];
    expect(await aplicarNativo(l, async () => 'ajustes', async (x) => { feitos.push(x); })).toBe('negado');
    expect(feitos[0].ativo).toBe(false);
  });
  it('desligar não pede permissão', async () => {
    let pediu = false;
    expect(await aplicarNativo({ ...l, ativo: false }, async () => { pediu = true; return 'sim'; }, async () => {})).toBe('desligado');
    expect(pediu).toBe(false);
  });
});
