"""Peças Staunton em 3D de verdade, renderizadas com luz de estúdio (ray marching de SDF em numpy).

Uso: python3 scripts/arte/pecas3d.py --saida public/pieces [--so cine-marfim] [--lado 256]
- Peão, torre, bispo, dama e rei são sólidos de revolução (perfil torneado); a torre tem ameias,
  o bispo o corte da mitra, a dama a coroa de pontas com pérolas, o rei a cruz.
- Cavalo: silhueta própria extrudada com borda arredondada sobre a base torneada.
- Luz: principal quente no alto à esquerda, contra-luz fria atrás à direita, preenchimento baixo,
  oclusão de ambiente, reflexo do estúdio (Fresnel) e sombra de contato na base.
- Saída: <conjunto>/<cor><letra>.svg com a imagem WebP dentro (as telas do app já esperam .svg).
Desenho e código próprios; nada de modelo 3D de terceiros.
"""
import argparse
import base64
import io
import os

import numpy as np
from PIL import Image, ImageFilter

# ---------------------------------------------------------------- perfis (raio, altura)
BASE = [(0.0, 0.0), (0.315, 0.0), (0.33, 0.018), (0.33, 0.04), (0.315, 0.058), (0.29, 0.068),
        (0.298, 0.08), (0.29, 0.094), (0.265, 0.104)]


def suavizar(pts, voltas=3):
    """Chaikin: arredonda o perfil mantendo as pontas."""
    p = np.array(pts, np.float32)
    for _ in range(voltas):
        q = [p[0]]
        for a, b in zip(p[:-1], p[1:]):
            q += [0.75 * a + 0.25 * b, 0.25 * a + 0.75 * b]
        q.append(p[-1])
        p = np.array(q, np.float32)
    return p


def bola(cy, r, de=-60, ate=90, n=10):
    """Arco do perfil de uma esfera (ângulos em graus, 90 = topo no eixo)."""
    return [(r * np.cos(np.radians(a)), cy + r * np.sin(np.radians(a))) for a in np.linspace(de, ate, n)]


PERFIS = {
    'P': BASE + [(0.235, 0.125), (0.2, 0.15), (0.15, 0.2), (0.112, 0.27), (0.092, 0.33), (0.14, 0.352), (0.147, 0.37),
                 (0.1, 0.392)] + bola(0.49, 0.118, -58),
    'R': BASE + [(0.248, 0.125), (0.212, 0.16), (0.185, 0.24), (0.172, 0.44), (0.18, 0.53), (0.205, 0.565), (0.232, 0.59),
                 (0.236, 0.70), (0.236, 0.715), (0.17, 0.715), (0.165, 0.67), (0.0, 0.67)],
    'B': BASE + [(0.232, 0.125), (0.185, 0.16), (0.135, 0.22), (0.102, 0.33), (0.098, 0.405), (0.152, 0.425), (0.156, 0.44),
                 (0.105, 0.458), (0.128, 0.5), (0.152, 0.575), (0.14, 0.655), (0.1, 0.72), (0.052, 0.765), (0.03, 0.775)]
         + bola(0.805, 0.036, -50),
    'Q': BASE + [(0.25, 0.125), (0.2, 0.165), (0.14, 0.25), (0.102, 0.44), (0.1, 0.55), (0.16, 0.57), (0.165, 0.588),
                 (0.112, 0.608), (0.128, 0.66), (0.17, 0.735), (0.2, 0.79), (0.2, 0.83), (0.15, 0.81), (0.11, 0.82),
                 (0.07, 0.86), (0.03, 0.875)] + bola(0.9, 0.04, -40),
    'K': BASE + [(0.255, 0.125), (0.205, 0.165), (0.145, 0.25), (0.106, 0.47), (0.104, 0.59), (0.166, 0.61), (0.17, 0.628),
                 (0.116, 0.648), (0.13, 0.7), (0.168, 0.78), (0.188, 0.84), (0.18, 0.855), (0.12, 0.87), (0.06, 0.895),
                 (0.04, 0.9), (0.0, 0.905)],
    'N': BASE + [(0.25, 0.125), (0.24, 0.16), (0.2, 0.175), (0.0, 0.175)],
}

# cavalo de perfil (olhando para a esquerda), x/y no plano
CAVALO = [(0.2, 0.16), (0.225, 0.28), (0.225, 0.4), (0.205, 0.5), (0.17, 0.585), (0.125, 0.655), (0.075, 0.71),
          (0.035, 0.745), (0.025, 0.8), (0.005, 0.86), (-0.02, 0.878), (-0.035, 0.85), (-0.045, 0.79), (-0.07, 0.775),
          (-0.11, 0.75), (-0.16, 0.705), (-0.21, 0.65), (-0.255, 0.59), (-0.29, 0.54), (-0.315, 0.505), (-0.326, 0.475),
          (-0.318, 0.45), (-0.3, 0.436), (-0.262, 0.44), (-0.292, 0.424), (-0.286, 0.404), (-0.255, 0.395), (-0.2, 0.405),
          (-0.14, 0.43), (-0.1, 0.445), (-0.075, 0.42), (-0.07, 0.37), (-0.09, 0.31), (-0.13, 0.25), (-0.165, 0.2),
          (-0.18, 0.16)]


# ---------------------------------------------------------------- SDF 2D em grade
def sdf_poligono_grade(poli, x0, x1, y0, y1, passo):
    xs = np.arange(x0, x1 + passo, passo, dtype=np.float32)
    ys = np.arange(y0, y1 + passo, passo, dtype=np.float32)
    X, Y = np.meshgrid(xs, ys)
    d = np.full(X.shape, 1e9, np.float32)
    dentro = np.zeros(X.shape, bool)
    n = len(poli)
    for i in range(n):
        ax, ay = poli[i]
        bx, by = poli[(i + 1) % n]
        ex, ey = bx - ax, by - ay
        wx, wy = X - ax, Y - ay
        t = np.clip((wx * ex + wy * ey) / max(ex * ex + ey * ey, 1e-12), 0, 1)
        d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        cruza = ((ay > Y) != (by > Y)) & (X < (bx - ax) * (Y - ay) / (by - ay + 1e-12) + ax)
        dentro ^= cruza
    return np.where(dentro, -1, 1) * np.sqrt(d), (x0, y0, passo, X.shape)


def amostrar(grade, px, py):
    g, (x0, y0, passo, (h, w)) = grade
    fx = (px - x0) / passo
    fy = (py - y0) / passo
    cx = np.clip(fx, 0, w - 1.001)
    cy = np.clip(fy, 0, h - 1.001)
    ix, iy = cx.astype(np.int32), cy.astype(np.int32)
    tx, ty = cx - ix, cy - iy
    v = (g[iy, ix] * (1 - tx) * (1 - ty) + g[iy, ix + 1] * tx * (1 - ty)
         + g[iy + 1, ix] * (1 - tx) * ty + g[iy + 1, ix + 1] * tx * ty)
    fora = np.sqrt(((fx - cx) * passo) ** 2 + ((fy - cy) * passo) ** 2)
    return v + fora


def sbox(p, c, h):
    q = np.abs(p - c) - h
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(axis=-1), 0)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


class Peca:
    def __init__(self, letra):
        self.letra = letra
        perfil = suavizar(PERFIS[letra])
        poli = [(0.0, perfil[0][1])] + [tuple(p) for p in perfil] + [(0.0, perfil[-1][1])]
        self.torno = sdf_poligono_grade(poli, 0, 0.42, -0.05, 1.1, 0.0012)
        if letra == 'N':
            self.cav = sdf_poligono_grade([tuple(p) for p in suavizar(CAVALO, 2)] + [(0.2, 0.16)], -0.45, 0.45, 0.05, 0.95, 0.0012)

    def sdf(self, p):
        # peças menores aumentadas para leitura no celular (escala uniforme: nada fica deformado)
        e = ESCALA[self.letra]
        k = np.array([LARGURA * e, ALTURA * e, LARGURA * e], np.float32)
        return self._sdf(p / k) * k.min()

    def _sdf(self, p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        rho = np.sqrt(x * x + z * z)
        d = amostrar(self.torno, rho, y)
        L = self.letra
        if L == 'R':  # ameias: 6 cortes no alto
            a = np.arctan2(z, x)
            setor = np.pi / 3
            lat = np.abs(((a + setor / 2) % setor) - setor / 2) * rho
            corte = np.maximum(lat - 0.028, 0.655 - y)
            d = np.maximum(d, -corte)
        elif L == 'B':  # corte inclinado da mitra
            n = np.array([0.62, 0.78, 0.0], np.float32)
            n /= np.linalg.norm(n)
            c = np.array([0.04, 0.63, 0.0], np.float32)
            plano = np.abs((p - c) @ n) - 0.011
            corte = np.maximum(plano, -0.0 - x)
            d = np.maximum(d, -corte)
        elif L == 'Q':  # pontas da coroa com pérolas
            a = np.arctan2(z, x)
            setor = np.pi / 4.5
            ang = np.abs(((a + setor / 2) % setor) - setor / 2)
            vale = 0.84 - ang * 0.45  # entalhe em V entre as pontas
            corte = np.maximum(vale - y, 0.125 - rho)
            d = np.maximum(d, -corte)
            ai = np.round(a / setor) * setor
            pc = np.stack([0.188 * np.cos(ai), np.full_like(ai, 0.842), 0.188 * np.sin(ai)], -1)
            d = smin(d, np.linalg.norm(p - pc, axis=-1) - 0.025, 0.012)
        elif L == 'K':  # cruz
            cruz = np.minimum(sbox(p, np.array([0, 0.94, 0], np.float32), np.array([0.022, 0.058, 0.022], np.float32)),
                              sbox(p, np.array([0, 0.948, 0], np.float32), np.array([0.052, 0.02, 0.022], np.float32))) - 0.006
            d = smin(d, cruz, 0.02)
        elif L == 'N':
            d2 = amostrar(self.cav, x, y)
            # mais fino no focinho, mais largo no pescoço
            meia = 0.075 + 0.03 * np.clip((x + 0.3) / 0.5, 0, 1)
            dz = np.abs(z) - meia
            ext = np.minimum(np.maximum(d2, dz), 0) + np.sqrt(np.maximum(d2, 0) ** 2 + np.maximum(dz, 0) ** 2) - 0.016
            ext = np.maximum(ext, 0.13 - y)
            # covas do olho e da narina dos dois lados
            for cx, cy, r in ((-0.165, 0.655, 0.03), (-0.292, 0.482, 0.02)):
                for lado in (1, -1):
                    c = np.stack([np.full_like(x, cx), np.full_like(x, cy), lado * (meia + 0.012)], -1)
                    ext = np.maximum(ext, -(np.linalg.norm(p - c, axis=-1) - r))
            d = smin(d, ext, 0.03)
        return d


# ---------------------------------------------------------------- materiais
MATERIAIS = {
    'cine-marfim': {
        'w': dict(cor=(0.97, 0.93, 0.84), spec=0.5, brilho=55, refl=0.2, veio=0.022),
        'b': dict(cor=(0.09, 0.065, 0.055), spec=0.9, brilho=90, refl=0.5, veio=0.06),
    },
    'cine-metal': {
        'w': dict(cor=(0.86, 0.88, 0.92), spec=1.4, brilho=70, refl=1.0, veio=0.0, metal=True),
        'b': dict(cor=(0.95, 0.68, 0.26), spec=1.4, brilho=60, refl=1.0, veio=0.0, metal=True),
    },
}

LARGURA, ALTURA = 1.0, 1.0
ESCALA = {'P': 1.3, 'N': 1.12, 'B': 1.08, 'R': 1.18, 'Q': 0.99, 'K': 0.96}

ELEV = np.radians(14)
DIR = np.array([0, -np.sin(ELEV), -np.cos(ELEV)], np.float32)
CIMA = np.array([0, np.cos(ELEV), -np.sin(ELEV)], np.float32)
DIREITA = np.array([1, 0, 0], np.float32)
CENTRO = np.array([0, 0.47, 0], np.float32)
VAO = 1.05

LUZES = [  # direção (para a luz), cor, força
    (np.array([-0.55, 0.75, 0.55]), np.array([1.0, 0.95, 0.86]), 1.0),
    (np.array([0.75, 0.35, -0.7]), np.array([0.6, 0.78, 1.0]), 0.75),
    (np.array([0.6, -0.1, 0.8]), np.array([1.0, 0.85, 0.7]), 0.22),
]


def normalizar(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def estudio(r):
    """Reflexo do estúdio: softbox em cima, chão escuro, faixa fria atrás."""
    t = np.clip(r[:, 1] * 0.5 + 0.5, 0, 1)[:, None]
    ceu = np.array([0.95, 0.93, 0.9]) * t ** 3 + np.array([0.08, 0.08, 0.1]) * (1 - t)
    caixa = np.exp(-((r[:, 0] + 0.4) ** 2 * 6 + (r[:, 1] - 0.85) ** 2 * 10))[:, None] * 1.4
    return ceu + caixa


def render(peca, mat, lado):
    n = lado * 2  # supersampling 2x
    u = (np.arange(n, dtype=np.float32) + 0.5) / n * VAO - VAO / 2
    U, V = np.meshgrid(u, -u)
    o = CENTRO + U[..., None] * DIREITA + V[..., None] * CIMA - 3 * DIR
    o = o.reshape(-1, 3).astype(np.float32)
    t = np.zeros(len(o), np.float32)
    vivo = np.ones(len(o), bool)
    acerto = np.zeros(len(o), bool)
    for _ in range(220):
        idx = np.nonzero(vivo)[0]
        if len(idx) == 0:
            break
        p = o[idx] + DIR * t[idx, None]
        d = peca.sdf(p)
        t[idx] += d * 0.7
        bateu = d < 0.0006
        acerto[idx[bateu]] = True
        vivo[idx[bateu | (t[idx] > 6)]] = False
    idx = np.nonzero(acerto)[0]
    p = o[idx] + DIR * t[idx, None]
    e = 0.0015
    nrm = np.stack([peca.sdf(p + [e, 0, 0]) - peca.sdf(p - [e, 0, 0]),
                    peca.sdf(p + [0, e, 0]) - peca.sdf(p - [0, e, 0]),
                    peca.sdf(p + [0, 0, e]) - peca.sdf(p - [0, 0, e])], -1)
    nrm = normalizar(nrm)
    ao = np.ones(len(p), np.float32)
    for k, h in enumerate([0.01, 0.025, 0.05, 0.09]):
        ao -= (h - np.minimum(peca.sdf(p + nrm * h), h)) * (2.5 / (k + 1))
    ao = np.clip(ao, 0.25, 1)
    cor_base = np.array(mat['cor'], np.float32)
    # veio leve da madeira (anéis subindo pela peça)
    veio = 1 + mat['veio'] * np.sin(p[:, 1] * 95 + np.sin(p[:, 0] * 23 + p[:, 2] * 17) * 2.2)
    alb = cor_base * veio[:, None]
    vista = -DIR
    cor = alb * np.array([0.24, 0.23, 0.26]) * ao[:, None]  # ambiente
    for ldir, lcor, forca in LUZES:
        l = ldir / np.linalg.norm(ldir)
        dif = np.clip((nrm @ l + 0.25) / 1.25, 0, 1)  # difusa "envolvente" (marfim translúcido)
        h = normalizar(l + vista)
        esp = np.clip(nrm @ h, 0, 1) ** mat['brilho'] * mat['spec']
        if mat.get('metal'):  # metal: pouca difusa, brilho na cor do metal
            cor += (alb * dif[:, None] * 0.22 + alb * esp[:, None]) * lcor * forca * (0.55 + 0.45 * ao[:, None])
        else:
            cor += (alb * dif[:, None] + esp[:, None]) * lcor * forca * (0.55 + 0.45 * ao[:, None])
    r = vista - 2 * (nrm @ vista)[:, None] * nrm
    if mat.get('metal'):  # reflexo do estúdio tingido pelo metal (Fresnel de Schlick com F0 = cor)
        f = (1 - np.clip(nrm @ vista, 0, 1))[:, None] ** 5
        f0 = alb
        cor = cor + estudio(-r) * (f0 + (1 - f0) * f) * ao[:, None] * 0.85
    else:
        fres = mat['refl'] * (0.25 + 0.75 * (1 - np.clip(nrm @ vista, 0, 1)) ** 4)
        cor = cor * (1 - fres[:, None] * 0.5) + estudio(-r) * fres[:, None] * ao[:, None]
    cor = cor / (1 + cor * 0.35)  # curva suave nos realces (tonemap)
    cor = np.clip(cor, 0, 1) ** (1 / 1.12)
    img = np.zeros((n * n, 4), np.float32)
    img[idx, :3] = cor
    img[idx, 3] = 1
    img = img.reshape(n, n, 4)
    rgba = Image.fromarray((img * 255).astype(np.uint8), 'RGBA')
    # sombra de contato embaixo da base
    sombra = Image.new('L', (n, n), 0)
    sp = np.zeros((n, n), np.uint8)
    yy, xx = np.mgrid[0:n, 0:n]
    cy, cx = n * 0.95, n / 2
    sp[((xx - cx) / (n * 0.4)) ** 2 + ((yy - cy) / (n * 0.034)) ** 2 < 1] = 120
    sombra = Image.fromarray(sp).filter(ImageFilter.GaussianBlur(n * 0.012))
    fundo = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    fundo.putalpha(sombra)
    # contorno escuro fino por baixo da peça (lê bem em casa clara e escura)
    a = rgba.getchannel('A').filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.8))
    contorno = Image.new('RGBA', (n, n), (30, 22, 16, 0))
    contorno.putalpha(a.point(lambda v: int(v * 0.6)))
    fundo.alpha_composite(contorno)
    fundo.alpha_composite(rgba)
    return fundo.resize((lado, lado), Image.LANCZOS)


def svg_com(img, lado):
    buf = io.BytesIO()
    img.save(buf, 'WEBP', quality=86, method=6)
    b64 = base64.b64encode(buf.getvalue()).decode()
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {lado} {lado}">'
            f'<image width="{lado}" height="{lado}" href="data:image/webp;base64,{b64}" xlink:href="data:image/webp;base64,{b64}"/></svg>')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--saida', required=True)
    ap.add_argument('--so', nargs='*')
    ap.add_argument('--letras', default='PNBRQK')
    ap.add_argument('--lado', type=int, default=256)
    a = ap.parse_args()
    pecas = {L: Peca(L) for L in a.letras}
    for conjunto, cores in MATERIAIS.items():
        if a.so and conjunto not in a.so:
            continue
        pasta = os.path.join(a.saida, conjunto)
        os.makedirs(pasta, exist_ok=True)
        for c, mat in cores.items():
            for L, peca in pecas.items():
                img = render(peca, mat, a.lado)
                destino = os.path.join(pasta, f'{c}{L}.svg')
                with open(destino, 'w') as f:
                    f.write(svg_com(img, a.lado))
                print(destino, os.path.getsize(destino) // 1024, 'KB')


if __name__ == '__main__':
    main()
