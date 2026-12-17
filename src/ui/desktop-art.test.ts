import { describe, expect, it } from 'vitest';
import { DESKTOP_ART } from './desktop-art';
describe('desktop art', () => {
 it('keeps unique ids and panoramic vector canvases', () => {
  const ids=DESKTOP_ART.map(x=>x.id);
  expect(new Set(ids).size).toBe(ids.length);
  for(const art of DESKTOP_ART) {
   const svg=art.svg();
   expect(svg).toContain('viewBox="0 0 2400 1350"');
   expect(svg).toContain('<svg');
   expect(svg).toContain('</svg>');
  }
 });
});
