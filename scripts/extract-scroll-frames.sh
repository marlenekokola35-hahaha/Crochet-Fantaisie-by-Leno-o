#!/usr/bin/env bash
# Découpe les vidéos de la scène « atelier » en images WebP pilotées par le scroll (même technique que Meëra, ScrollUnboxing).
# Pourquoi : une vidéo qu'on fait avancer au scroll doit être téléchargée en entier et sait mal « sauter » d'un instant à l'autre ;
# des images séparées s'affichent dès qu'elles arrivent, la plus proche de la position d'abord (src/components/landing/ScrollVideo.tsx).
# Usage : scripts/extract-scroll-frames.sh [vidéo 9:16] [vidéo 16:9] [images par seconde]
#   par défaut : public/video/robe-9x16.mp4 public/video/robe-16x9.mp4 12
# Sortie : public/scroll/atelier/{portrait,landscape}/0001.webp… + manifest.json (OUT_DIR pour changer de dossier, Q pour la qualité).
set -euo pipefail
PORTRAIT="${1:-public/video/robe-9x16.mp4}"; LANDSCAPE="${2:-public/video/robe-16x9.mp4}"; FPS="${3:-12}"
OUT="${OUT_DIR:-public/scroll/atelier}"
mkdir -p "$OUT"
extract() { # nom fichier → écrit les images, affiche « nombre largeur hauteur »
  rm -rf "${OUT:?}/$1"; mkdir -p "$OUT/$1"
  ffmpeg -v error -y -i "$2" -vf "fps=$FPS" -an -c:v libwebp -quality "${Q:-74}" -compression_level 6 "$OUT/$1/%04d.webp"
  local size; size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$2")
  echo "$(ls "$OUT/$1" | wc -l | tr -d ' ') ${size%x*} ${size#*x}"
}
read -r PC PW PH <<< "$(extract portrait "$PORTRAIT")"
read -r LC LW LH <<< "$(extract landscape "$LANDSCAPE")"
echo "{\"portrait\":{\"count\":$PC,\"width\":$PW,\"height\":$PH},\"landscape\":{\"count\":$LC,\"width\":$LW,\"height\":$LH}}" > "$OUT/manifest.json"
echo "OK : $OUT/manifest.json"; du -sh "$OUT"
