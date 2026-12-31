#!/usr/bin/env bash
# Dijalankan sekali di server Vast.ai (Ubuntu, kartu NVIDIA). Memasang Blender 5.3.1 sebagai modul Python.
set -euo pipefail
cd "$(dirname "$0")"
export DEBIAN_FRONTEND=noninteractive; SUDO=$([ "$(id -u)" = 0 ] || echo sudo)
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv
$SUDO apt-get update -qq
$SUDO apt-get install -y -qq curl ca-certificates tmux libxi6 libxkbcommon0 libsm6 libice6 libgl1 libegl1 libxrender1 libxxf86vm1 libxfixes3 libgomp1 > /dev/null
command -v uv > /dev/null || { curl -LsSf https://astral.sh/uv/install.sh | sh; }
export PATH="$HOME/.local/bin:$PATH"
uv venv --python 3.13 .venv --clear -q
uv pip install -q --python .venv/bin/python "bpy==5.3.1" --extra-index-url https://download.blender.org/pypi/
.venv/bin/python render.py --mutu ultra --cek --ulang --kamera kasir 2>&1 | grep -E "Alat render|SELESAI|Error"
echo "SIAP. Pastikan baris 'Alat render' di atas menyebut OPTIX atau CUDA, bukan CPU."
