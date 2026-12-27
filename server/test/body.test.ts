import { describe, expect, it } from 'vitest';
import { readBytesLimited, readTextLimited } from '../src/body';

describe('limites de corpo em streaming', () => {
  it('aceita corpo exatamente no limite mesmo sem Content-Length', async () => {
    const req = new Request('https://api.test/upload', { method: 'POST', body: '12345' });
    expect(await readTextLimited(req, 5)).toBe('12345');
  });

  it('interrompe corpo chunked que ultrapassa o limite', async () => {
    const req = new Request('https://api.test/upload', { method: 'POST', body: '1234567890' });
    expect(await readBytesLimited(req, 5)).toBeNull();
  });

  it('rejeita Content-Length acima do limite antes de consumir o corpo', async () => {
    const req = new Request('https://api.test/upload', {
      method: 'POST',
      headers: { 'content-length': '100' },
      body: 'curto',
    });
    expect(await readTextLimited(req, 10)).toBeNull();
  });

  it('rejeita clone acima do limite sem bloquear a leitura do request original', async () => {
    const req = new Request('https://api.test/upload', { method: 'POST', body: '1234567890' });
    expect(await readTextLimited(req.clone(), 5)).toBeNull();
    expect(await readTextLimited(req, 10)).toBe('1234567890');
  });

  it('rejeita UTF-8 inválido em corpos de texto', async () => {
    const req = new Request('https://api.test/upload', {
      method: 'POST',
      body: new Uint8Array([0xc3, 0x28]),
    });
    expect(await readTextLimited(req, 10)).toBeNull();
  });
});
