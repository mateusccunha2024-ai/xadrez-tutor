#!/usr/bin/env bash
# Baixa o U²-Net (Apache-2.0, export ONNX do rembg) e confere o SHA-256 (mesmo registro do Doory Offline).
# O arquivo (176 MB) não vai para o repositório.
set -euo pipefail
DEST="${1:-.cache/arte}"
mkdir -p "$DEST"
curl -fL -o "$DEST/u2net.onnx" https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx
echo "8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491  $DEST/u2net.onnx" | sha256sum -c -
