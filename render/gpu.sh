#!/usr/bin/env bash
# Di server sewaan: memasang Blender 5.3.1, lalu merender. Aman dijalankan ulang.
set -euo pipefail
cd "$(dirname "$0")"; export DEBIAN_FRONTEND=noninteractive PATH="$HOME/.local/bin:$PATH"; SUDO=$([ "$(id -u)" = 0 ] || echo sudo)
if [ ! -f .siap ]; then
  $SUDO apt-get update -qq; $SUDO apt-get install -y -qq curl ca-certificates libxi6 libxkbcommon0 libsm6 libice6 libgl1 libegl1 libxrender1 libxxf86vm1 libxfixes3 libgomp1 > /dev/null
  command -v uv > /dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh
  uv venv --python 3.13 .venv --clear -q; uv pip install -q --python .venv/bin/python "bpy==5.3.1" --extra-index-url https://download.blender.org/pypi/
  touch .siap; echo "TERPASANG"
fi
.venv/bin/python -u gpu.py "$@" 2>&1 | grep --line-buffered -E "Alat render|SELESAI|SUDAH ADA|Error|Traceback|GPU NVIDIA|denoiser"
