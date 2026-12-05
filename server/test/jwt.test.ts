import { describe, expect, it } from 'vitest';
import { signJwt, verifyJwt } from '../src/jwt';
import { b64urlEncode } from '../src/util';
import { SECRET } from './helpers';

const now = 1_800_000_000_000;
const claims = { sub: 'i:abc', plan: 'free' as const, iat: now / 1000, exp: now / 1000 + 60 };

describe('JWT HS256', () => {
  it('assina e verifica', async () => {
    const t = await signJwt(claims, SECRET);
    expect(await verifyJwt(t, SECRET, now)).toMatchObject({ sub: 'i:abc', plan: 'free' });
  });
  it('rejeita expirado, segredo errado e adulterado', async () => {
    const t = await signJwt(claims, SECRET);
    expect(await verifyJwt(t, SECRET, now + 61_000)).toBeNull();
    expect(await verifyJwt(t, 'outro-segredo-com-mais-de-32-caracteres-xx', now)).toBeNull();
    const [h, , s] = t.split('.');
    const forged = b64urlEncode(JSON.stringify({ ...claims, plan: 'premium' }));
    expect(await verifyJwt(`${h}.${forged}.${s}`, SECRET, now)).toBeNull();
  });
  it('rejeita alg none', async () => {
    const h = b64urlEncode(JSON.stringify({ alg: 'none', typ: 'JWT' }));
    const b = b64urlEncode(JSON.stringify(claims));
    expect(await verifyJwt(`${h}.${b}.`, SECRET, now)).toBeNull();
  });
  it('recusa segredo curto', async () => {
    await expect(signJwt(claims, 'curto')).rejects.toThrow();
    expect(await verifyJwt('a.b.c', 'curto', now)).toBeNull();
  });
});
