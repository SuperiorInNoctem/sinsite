#!/usr/bin/env bash
# Verkleint grote foto's in assets/ en haalt verborgen gegevens weg, zoals de
# plek waar een foto is gemaakt. Kleine foto's zonder locatie blijven zoals ze zijn.
set -euo pipefail

MAX_RAND=1600        # langste kant in beeldpunten
MAX_BYTES=900000     # ongeveer 0,9 MB

find assets -type f \( -iname '*.jpg' -o -iname '*.jpeg' \) -print0 |
while IFS= read -r -d '' foto; do
  bytes=$(stat -c %s "$foto")
  gegevens=$(identify -format '%w %h %[EXIF:GPSLatitude]\n' "$foto" 2>/dev/null | head -n 1) || true
  read -r breed hoog locatie <<< "$gegevens" || true
  if [ -z "${breed:-}" ] || [ -z "${hoog:-}" ]; then
    echo "Overgeslagen, niet te lezen: $foto"
    continue
  fi

  te_groot=nee
  if [ "$bytes" -gt "$MAX_BYTES" ] && { [ "$breed" -gt "$MAX_RAND" ] || [ "$hoog" -gt "$MAX_RAND" ]; }; then
    te_groot=ja
  fi
  if [ "$te_groot" = nee ] && [ -z "${locatie:-}" ]; then
    continue
  fi

  mogrify -auto-orient -resize "${MAX_RAND}x${MAX_RAND}>" -strip -quality 82 "$foto"
  echo "Verkleind: $foto ($bytes -> $(stat -c %s "$foto") bytes)"
done
