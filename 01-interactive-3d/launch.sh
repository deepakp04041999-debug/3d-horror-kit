#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
echo "Serving Ghost-Series 3D Horror Kit at http://localhost:8080/01-interactive-3d/"
python3 -m http.server 8080 --directory "$ROOT"
