#!/usr/bin/env bash
# À lancer UNE fois, à la racine du projet, après avoir copié le zip v0.17 : un zip ne peut pas supprimer de fichiers.
# Retire les pages CGU/CGV (cause de l'échec du build : `TERMS_TEXTS_VALIDATED` n'existe plus) et les documents remplacés.
# Ensuite : git add -A && git commit -m "v0.17 : retire CGU/CGV, retours de la cliente" && git push
set -euo pipefail
FILES=(
  "src/app/(boutique)/cgu"
  "src/app/(boutique)/cgv"
  "src/content/terms-pages.ts"
  "tests/unit/terms-pages.test.ts"
  "docs/cahier_des_charges_crochet_fantaisie_v1_11.md"
  "docs/cahier_des_charges_crochet_fantaisie_v1_13.md"
  "docs/cahier_des_charges_crochet_fantaisie_v1_15.md"
  "docs/cahier_des_charges_crochet_fantaisie_v1_16.md"
  "docs/cahier_des_charges_crochet_fantaisie_v1_17.md"
  "docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_10.md"
  "docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_13.md"
  "docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_15.md"
  "docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_16.md"
  "docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_17.md"
  "docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_18.md"
  "MANIFESTE-v0.13-lot-J-et-etape-8.txt"
  "MANIFESTE-v0.14.txt"
  "MANIFESTE-v0.15-lot-C-et-theme-vert.txt"
  "MANIFESTE-v0.16-lot-C-lot-G-theme-vert-sequence.txt"
)
for f in "${FILES[@]}"; do
  if [ -e "$f" ]; then
    git rm -r -q --ignore-unmatch -- "$f" 2>/dev/null || true
    rm -rf -- "$f"
    echo "supprimé : $f"
  fi
done
echo "OK. Vérifiez ensuite : npm run build"
