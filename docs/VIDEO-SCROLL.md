# Vidéo pilotée par le scroll (plan maj 8, lot I)

Une scène de l'accueil où la vidéo **avance quand on défile** : on la fait avancer et reculer avec le doigt. Composant : `src/components/landing/ScrollVideo.tsx`. Aucune dépendance nouvelle (GSAP n'est pas nécessaire).

## Où la placer : le bloc 3

La scène remplace le bloc 3 de l'accueil, « Comment fonctionne la location ? ». Raisons :
- ses six étapes servent naturellement de légendes qui apparaissent une à une ;
- l'accueil garde **dix blocs** (P-18) ;
- elle vient après la collection : le chemin du héros vers une fiche robe reste direct, et la vidéo ne retarde pas le premier affichage.

À éviter : le héros (poids de la vidéo au premier affichage) et le milieu de la collection (on veut que la cliente arrive vite à une robe). Si Leno'o préfère une ouverture plus spectaculaire, l'autre emplacement raisonnable est juste après le héros, avec trois légendes seulement.

## Comportement

- Section haute de ~5 écrans (`lengthVh`), scène collée en haut (`position: sticky`) ; la vidéo suit le défilement avec un léger amortissement ; les légendes s'allument une à une.
- **Sans JavaScript, avec « réduire les animations », ou si la vidéo ne se charge pas** : image de repli + légendes en liste. Rien n'est perdu, et les légendes restent toutes lues par les lecteurs d'écran.
- Format 9:16 sur un écran plus haut que large, 16:9 sinon (si seule la version 16:9 existe, elle sert partout).
- Aucun ancêtre de la section ne doit avoir `overflow: hidden` ou `auto` : cela casse `position: sticky`.

## Fiche de la vidéo (à produire)

- **Durée** : 6 à 8 secondes, un seul mouvement de caméra continu, **sans coupe**.
- **Contenu** : une robe en crochet qui se révèle, lumière chaude, tissu qui bouge à peine ; **sans texte incrusté ni logo** (les légendes sont dans la page).
- **Palette** : vert profond, or, ivoire (celle du site).
- **Deux formats** : 9:16 (téléphone, prioritaire : la plupart des visiteuses) et 16:9 (ordinateur).
- **Première image** = image de repli (`poster`), légère, au même cadrage.
- **Dernière image** : cadrage calme, qui supporte d'être regardée longtemps (on y reste pendant la dernière légende).

## Encodage (important pour la fluidité)

Une vidéo classique saccade quand on la fait avancer image par image. Il faut une vidéo **sans son** où **chaque image est une image clé** (`-g 1`) :

```bash
# 16:9, 1280 px de large
ffmpeg -i source-16x9.mp4 -an -vf "scale=1280:-2,fps=24" -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 24 -g 1 -movflags +faststart robe-16x9.mp4

# 9:16, 720 px de large (source verticale)
ffmpeg -i source-9x16.mp4 -an -vf "scale=720:-2,fps=24" -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 24 -g 1 -movflags +faststart robe-9x16.mp4

# Image de repli (première image de la version verticale)
ffmpeg -i robe-9x16.mp4 -frames:v 1 -vf "scale=720:-2" -q:v 3 robe-poster.jpg
```

Une vidéo « image par image » pèse plus qu'une vidéo classique : contrôler le poids de chaque fichier (viser moins d'une dizaine de Mo) ; sinon baisser la définition, la cadence ou la durée.

## Hébergement et politique de sécurité

- Les fichiers peuvent aller dans `public/video/` (servis par Vercel) ou sur Cloudinary. Dans les deux cas, ils comptent dans la bande passante du service.
- `config/security-headers` : ajouter la source à `media-src` (`'self'` pour `public/video/` ; `https://res.cloudinary.com` pour Cloudinary).

## À essayer avant de publier

- [ ] iPhone, Safari **réel** (la vidéo doit être muette et `playsInline`, le composant le fait ; le mode économie d'énergie peut changer le comportement).
- [ ] Android, Chrome.
- [ ] Ordinateur, avec la molette et avec le pavé tactile.
- [ ] « Réduire les animations » activé : liste statique lisible.
- [ ] JavaScript coupé : liste statique lisible.
- [ ] Connexion lente : l'image de repli s'affiche d'abord, la scène ne bloque pas la page.
- [ ] Le menu et le bouton WhatsApp flottant restent utilisables pendant la scène.
