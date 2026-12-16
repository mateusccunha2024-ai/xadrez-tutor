"""Texturas "cinema" dos tabuleiros nobres: madeira marchetada, mármore, granito, ardósia, couro, pedra-sabão.

Uso: python3 scripts/arte/tabuleiros.py --saida public/boards
Arte procedural própria (ruído fractal em numpy), sem foto de terceiros. Cada casa é uma peça separada:
veio com fase e tom próprios, como num tabuleiro marchetado de verdade. a8 é casa clara.
A luz (principal, vinheta, chanfro) NÃO entra aqui: é a camada --board-luz do CSS, comum a todos.
Sementes fixas: rodar de novo dá os mesmos arquivos.
"""
import argparse
import os

import numpy as np
from PIL import Image

LADO = 1024
CASA = LADO // 8


def ruido(rng: np.random.Generator, w: int, h: int, gx: int, gy: int) -> np.ndarray:
    """Ruído de valor suave: grade aleatória gx x gy ampliada (bicúbica) para w x h, em 0..1."""
    g = (rng.random((gy, gx)) * 255).astype(np.uint8)
    return np.asarray(Image.fromarray(g).resize((w, h), Image.BICUBIC), dtype=np.float32) / 255


def fbm(rng, w, h, gx, gy, oitavas=5, ganho=0.5) -> np.ndarray:
    tot, amp, soma = np.zeros((h, w), np.float32), 1.0, 0.0
    for o in range(oitavas):
        tot += amp * ruido(rng, w, h, max(2, gx * 2 ** o), max(2, gy * 2 ** o))
        soma += amp
        amp *= ganho
    return tot / soma


def mistura(a, b, t):
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    return a + (b - a) * t[..., None]


# ---------- madeira ----------
def madeira_casa(rng, clara, escura, veio, girada):
    """Uma casa de madeira: anéis distorcidos + veio fino + poros. `girada` = veio na vertical."""
    n = CASA * 2  # gera maior e recorta: borda sem repetição
    # o veio corre no eixo x: a distorção muda devagar ao longo dele e um pouco mais na transversal
    warp = fbm(rng, n, n, 2, 4, 2)
    v = np.linspace(0, 1, n, dtype=np.float32)[:, None] + warp * 0.18
    aneis = 0.5 + 0.5 * np.sin(v * np.pi * (22 + rng.random() * 14) + rng.random() * 6.28)
    aneis = aneis ** 3
    largos = fbm(rng, n, n, 1, 6, 2)  # faixas largas de tom (cerne/alburno)
    fino = fbm(rng, n, n, 2, 120, 2)  # riscos longos e finos ao longo do veio
    poros = (ruido(rng, n, n, 40, 260) > 0.8).astype(np.float32)
    t = np.clip(aneis * 0.45 + (largos - 0.5) * 0.9 + (fino - 0.5) * 0.9 + poros * 0.18 + 0.25, 0, 1)
    cor = mistura(clara, escura, t * veio)
    tom = 0.94 + rng.random() * 0.1  # cada peça de madeira é um pouco diferente
    cor = cor * tom
    y0, x0 = rng.integers(0, n - CASA, 2)
    cor = cor[y0:y0 + CASA, x0:x0 + CASA]
    return np.transpose(cor, (1, 0, 2)) if girada else cor


def madeira(semente, claro, escuro, veio_claro=0.45, veio_escuro=0.55):
    rng = np.random.default_rng(semente)
    img = np.zeros((LADO, LADO, 3), np.float32)
    for y in range(8):
        for x in range(8):
            escura = (x + y) % 2 == 1
            base = escuro if escura else claro
            c1 = np.array(base[0], np.float32)
            c2 = np.array(base[1], np.float32)
            casa = madeira_casa(rng, c1, c2, veio_escuro if escura else veio_claro, girada=(x + y) % 2 == 1)
            img[y * CASA:(y + 1) * CASA, x * CASA:(x + 1) * CASA] = casa
    return juntas(img)


# ---------- pedra ----------
def veios(rng, w, h, freq, turb, finura):
    """Veios ramificados: ruído de crista (1 - |2·fbm - 1|); `freq` = densidade."""
    del turb
    f = fbm(rng, w, h, max(2, int(freq * 0.6)), max(2, int(freq)), 5, 0.55)
    crista = 1 - np.abs(2 * f - 1)
    return np.clip(crista, 0, 1) ** finura


def pedra(semente, claro, escuro, tipo):
    rng = np.random.default_rng(semente)
    img = np.zeros((LADO, LADO, 3), np.float32)
    # uma laje para as claras e outra para as escuras, cada casa um recorte diferente da laje
    lajes = {}
    for nome, (c1, c2, c3) in (('c', claro), ('e', escuro)):
        n = LADO
        base = fbm(rng, n, n, 3, 3, 6)
        if tipo == 'marmore':
            v = np.clip(veios(rng, n, n, 5, 4, 34) * 0.42 + veios(rng, n, n, 11, 3, 70) * 0.22, 0, 1)
            nuvem = fbm(rng, n, n, 2, 2, 4)
            t = np.clip(base * 0.3 + (nuvem - 0.5) * 0.5 + 0.2, 0, 1)
            cor = mistura(c1, c2, t)
            cor = cor + (np.array(c3, np.float32) - cor) * v[..., None]
        elif tipo == 'granito':
            m = fbm(rng, n, n, 6, 6, 3)
            pintas = (ruido(rng, n, n, 260, 260) > 0.78).astype(np.float32)
            claras = (ruido(rng, n, n, 300, 300) > 0.86).astype(np.float32)
            cor = mistura(c1, c2, np.clip(m * 0.6 + pintas * 0.55, 0, 1))
            cor = cor + (np.array(c3, np.float32) - cor) * (claras * 0.7)[..., None]
        elif tipo == 'ardosia':
            camadas = fbm(rng, n, n, 2, 18, 5)  # estratos horizontais
            cor = mistura(c1, c2, np.clip(camadas * 0.9 + (base - 0.5) * 0.4, 0, 1))
            brilho = veios(rng, n, n, 3, 2, 40) * 0.2
            cor = cor + (np.array(c3, np.float32) - cor) * brilho[..., None]
        elif tipo == 'couro':
            g1 = np.abs(fbm(rng, n, n, 90, 90, 2) - 0.5) * 2  # granulado fino
            cor = mistura(c1, c2, np.clip(base * 0.7 + (1 - g1) ** 4 * 0.22, 0, 1))
            vinco = veios(rng, n, n, 3, 0, 90) * 0.2
            cor = cor + (np.array(c3, np.float32) - cor) * vinco[..., None]
        else:  # pedra-sabão
            m = fbm(rng, n, n, 3, 3, 6)
            v = veios(rng, n, n, 4, 4, 30) * 0.45
            cor = mistura(c1, c2, np.clip(m * 0.8, 0, 1))
            cor = cor + (np.array(c3, np.float32) - cor) * v[..., None]
        lajes[nome] = cor
    for y in range(8):
        for x in range(8):
            laje = lajes['e' if (x + y) % 2 else 'c']
            yy, xx = rng.integers(0, LADO - CASA, 2)
            img[y * CASA:(y + 1) * CASA, x * CASA:(x + 1) * CASA] = laje[yy:yy + CASA, xx:xx + CASA] * (0.97 + rng.random() * 0.06)
    return juntas(img)


def juntas(img: np.ndarray) -> np.ndarray:
    """Junta fina e escura entre as peças (marchetaria), 1/128 da casa."""
    for i in range(1, 8):
        p = i * CASA
        img[p - 1:p + 1, :] *= 0.72
        img[:, p - 1:p + 1] *= 0.72
    return img


# (clara: tom1, tom2) (escura: tom1, tom2) — madeiras
MADEIRAS = {
    'classica': (((246, 226, 192), (214, 178, 128)), ((182, 134, 92), (120, 78, 46))),
    'madeira': (((240, 206, 148), (196, 150, 86)), ((160, 104, 54), (96, 56, 24))),
    'nogueira': (((214, 186, 146), (164, 128, 88)), ((112, 74, 50), (58, 36, 22))),
    'bordo': (((246, 232, 204), (222, 196, 150)), ((196, 150, 96), (140, 98, 56))),
    'mogno': (((236, 190, 146), (198, 140, 96)), ((132, 52, 34), (72, 22, 14))),
}
# (clara: base1, base2, veio) (escura: base1, base2, veio) — pedras
PEDRAS = {
    'marmore': ('marmore', ((242, 241, 238), (222, 220, 215), (150, 150, 158)), ((120, 128, 138), (82, 90, 100), (220, 222, 226))),
    'marmore-verde': ('marmore', ((232, 238, 228), (210, 220, 206), (126, 150, 128)), ((84, 122, 98), (40, 78, 58), (198, 222, 200))),
    'granito': ('granito', ((196, 198, 200), (150, 152, 156), (246, 246, 246)), ((104, 108, 112), (54, 56, 60), (196, 198, 200))),
    'ardosia': ('ardosia', ((150, 160, 170), (112, 122, 132), (190, 200, 210)), ((66, 74, 84), (40, 46, 54), (110, 120, 132))),
    'couro': ('couro', ((222, 196, 162), (186, 152, 116), (150, 116, 84)), ((132, 88, 58), (82, 50, 30), (54, 30, 16))),
    'pedra-sabao': ('pedra-sabao', ((176, 188, 178), (148, 160, 150), (208, 216, 208)), ((96, 110, 100), (66, 78, 70), (140, 152, 142))),
}


def salvar(img: np.ndarray, destino: str) -> None:
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGB').save(destino, 'WEBP', quality=84, method=6)
    print(destino, os.path.getsize(destino) // 1024, 'KB')


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--saida', required=True)
    ap.add_argument('--so', nargs='*', help='gera só estes ids')
    a = ap.parse_args()
    os.makedirs(a.saida, exist_ok=True)
    for i, (bid, (c, e)) in enumerate(MADEIRAS.items()):
        if a.so and bid not in a.so:
            continue
        salvar(madeira(100 + i, c, e), os.path.join(a.saida, f'{bid}.webp'))
    for i, (bid, (tipo, c, e)) in enumerate(PEDRAS.items()):
        if a.so and bid not in a.so:
            continue
        salvar(pedra(200 + i, c, e, tipo), os.path.join(a.saida, f'{bid}.webp'))


if __name__ == '__main__':
    main()
