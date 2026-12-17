#!/usr/bin/env bash
# Arma el zip para publicar NexoDesign como app Node.js en Hostinger:
#   package.json + server.js en la raíz, y el sitio en public/ (sin .htaccess,
#   que en una app Node no se aplica; server.js reproduce sus reglas).
# Uso: bash herramientas/empaquetar-node.sh [salida.zip]
set -euo pipefail
BASE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$(mktemp -d)/app.zip}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp "$BASE/servidor-node/server.js" "$BASE/servidor-node/package.json" "$TMP/"
cp -a "$BASE/public_html" "$TMP/public"
rm -f "$TMP/public/.htaccess"
(cd "$TMP" && node server.js --check >/dev/null && zip -qr -X "$OUT" .)
echo "$OUT"
