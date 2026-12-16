"""Recorte por IA local (U²-Net, Apache-2.0), na mesma receita do Doory Offline.

Uso: python3 scripts/arte/recorte.py MODELO.onnx ENTRADA... --saida PASTA
Gera PASTA/<nome>.png com fundo transparente. A máscara do modelo sai em 320x320;
um filtro guiado pela própria imagem devolve a borda fina (cabelo, gola) no tamanho original.
O modelo não vai para o repositório: baixe com scripts/arte/baixar-modelo.sh.
"""
import argparse
import os

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

MEDIA = np.array([0.485, 0.456, 0.406], dtype=np.float32)
DESVIO = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def mascara(sessao: ort.InferenceSession, img: Image.Image) -> np.ndarray:
    x = np.asarray(img.convert('RGB').resize((320, 320), Image.LANCZOS), dtype=np.float32)
    x = x / max(x.max(), 1e-6)
    x = (x - MEDIA) / DESVIO
    x = x.transpose(2, 0, 1)[None]
    saida = sessao.run(None, {sessao.get_inputs()[0].name: x})[0][0, 0]
    m = (saida - saida.min()) / max(saida.max() - saida.min(), 1e-6)
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize(img.size, Image.BICUBIC), dtype=np.float32) / 255


def caixa(a: np.ndarray, r: int) -> np.ndarray:
    """Média numa janela (2r+1)² por soma acumulada."""
    s = np.cumsum(np.cumsum(np.pad(a, ((r + 1, r), (r + 1, r)), mode='edge'), 0), 1)
    return (s[2 * r + 1:, 2 * r + 1:] - s[:-2 * r - 1, 2 * r + 1:] - s[2 * r + 1:, :-2 * r - 1] + s[:-2 * r - 1, :-2 * r - 1]) / (2 * r + 1) ** 2


def guiado(guia: np.ndarray, p: np.ndarray, r: int = 8, eps: float = 1e-4) -> np.ndarray:
    mi, mp = caixa(guia, r), caixa(p, r)
    a = (caixa(guia * p, r) - mi * mp) / (caixa(guia * guia, r) - mi * mi + eps)
    b = mp - a * mi
    return caixa(a, r) * guia + caixa(b, r)


def recortar(sessao: ort.InferenceSession, caminho: str, pasta: str) -> str:
    img = Image.open(caminho).convert('RGB')
    m = mascara(sessao, img)
    cinza = np.asarray(img.convert('L'), dtype=np.float32) / 255
    alfa = np.clip(guiado(cinza, m), 0, 1)
    # núcleo firme, borda macia: o que o modelo tem certeza fica opaco
    alfa = np.clip((alfa - 0.08) / 0.84, 0, 1)
    # a arte tem um brilho escuro em volta do contorno: encolhe a borda ~2 px (mínimo numa janela 5x5)
    alfa = np.asarray(Image.fromarray((alfa * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)), dtype=np.float32) / 255
    rgba = np.dstack([np.asarray(img), (alfa * 255).astype(np.uint8)])
    destino = os.path.join(pasta, os.path.splitext(os.path.basename(caminho))[0] + '.png')
    Image.fromarray(rgba, 'RGBA').save(destino, optimize=True)
    return destino


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('modelo')
    ap.add_argument('entradas', nargs='+')
    ap.add_argument('--saida', required=True)
    a = ap.parse_args()
    os.makedirs(a.saida, exist_ok=True)
    sessao = ort.InferenceSession(a.modelo, providers=['CPUExecutionProvider'])
    for e in a.entradas:
        print(recortar(sessao, e, a.saida))


if __name__ == '__main__':
    main()
