"""Clever Hans "cinema": pega os recortes (recorte.py) e grava a luz de contorno em cada pose.

Uso: python3 scripts/arte/hans-cine.py PASTA_DOS_RECORTES --saida public/brand/cine
- Todas as poses saem no mesmo quadro (o da expressão, 1254x1254): a base clever-hans entra
  alinhada como "neutro", com o mesmo encaixe que o HansSvg usava (sem fantasma no crossfade).
- Luz de contorno (rim light) fria à direita e quente à esquerda, como num set de cinema,
  gravada no arquivo: no aparelho não custa nada (nada de filter/drop-shadow animado).
- Saída: WebP com transparência em 640 e 320 px.
"""
import argparse
import os

import numpy as np
from PIL import Image, ImageFilter

QUADRO = 1254
# encaixe da base no quadro (mesmos números do CSS antigo: left -10.34%, top -2.98%, 122.37% x 111.65%)
BASE_TAM = (round(QUADRO * 1.2237), round(QUADRO * 1.1165))
BASE_POS = (round(QUADRO * -0.1034), round(QUADRO * -0.0298))

LUZES = [
    # (deslocamento x, y em px no quadro, cor, força)
    (-14, 8, (140, 205, 255), 1.4),   # contra-luz fria vindo da direita/alto
    (12, 10, (255, 178, 110), 0.7),   # preenchimento quente vindo da esquerda
]


def alinhar_base(img: Image.Image) -> Image.Image:
    q = Image.new('RGBA', (QUADRO, QUADRO), (0, 0, 0, 0))
    q.alpha_composite(img.resize(BASE_TAM, Image.LANCZOS), dest=(0, 0), source=(-BASE_POS[0], -BASE_POS[1]))
    return q


def deslocar(a: np.ndarray, dx: int, dy: int) -> np.ndarray:
    out = np.zeros_like(a)
    h, w = a.shape
    ys, yd = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
    xs, xd = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
    out[yd, xd] = a[ys, xs]
    return out


def borrar(a: np.ndarray, r: float) -> np.ndarray:
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255


def luz_de_contorno(img: Image.Image) -> Image.Image:
    rgba = np.asarray(img, dtype=np.float32) / 255
    cor, alfa = rgba[..., :3], rgba[..., 3]
    # a luz só "pega" no alto do corpo (cabelo, rosto, ombros), some para baixo
    altura = np.linspace(1, 0.35, alfa.shape[0], dtype=np.float32)[:, None]
    for dx, dy, tom, forca in LUZES:
        borda = np.clip(alfa - deslocar(alfa, dx, dy), 0, 1)
        borda = np.clip(borrar(borda, 4) * alfa * altura * forca, 0, 1)
        t = np.array(tom, dtype=np.float32) / 255
        cor = 1 - (1 - cor) * (1 - t * borda[..., None])  # "screen": soma luz sem estourar
    return Image.fromarray((np.clip(np.dstack([cor, alfa]), 0, 1) * 255).round().astype(np.uint8), 'RGBA')


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('recortes')
    ap.add_argument('--saida', required=True)
    a = ap.parse_args()
    os.makedirs(a.saida, exist_ok=True)
    poses = {'neutro': 'clever-hans', 'falando': 'hans-falando', 'feliz': 'hans-feliz',
             'pensando': 'hans-pensando', 'preocupado': 'hans-preocupado', 'surpreso': 'hans-surpreso'}
    for pose, arq in poses.items():
        img = Image.open(os.path.join(a.recortes, arq + '.png')).convert('RGBA')
        if pose == 'neutro':
            img = alinhar_base(img)
        img = luz_de_contorno(img)
        for lado in (640, 320):
            destino = os.path.join(a.saida, f'hans-{pose}-{lado}.webp')
            img.resize((lado, lado), Image.LANCZOS).save(destino, 'WEBP', quality=88, method=6)
            print(destino, os.path.getsize(destino) // 1024, 'KB')


if __name__ == '__main__':
    main()
