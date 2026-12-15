# Lusail (Qatar) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/lusail-2025/`
(une image toutes les 4 s, t 2 à 86) et `design/2026-12-14/references/outils/ob-lusail.png`.

## Sources

- Onboard pole 2025 (Piastri, 1:19.387), chaîne officielle F1 : https://www.youtube.com/watch?v=j63gdbihAF8
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Losail International Circuit » : 8 fichiers directs (CC BY et CC BY-SA, aucun CC0) ; sous-catégories surtout moto, « … circuit maps ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/lusail.js` (cadre `desert`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Course de nuit** : rangées continues de **projecteurs** blancs sur mâts tout autour (tout le tour).
- **Dégagements d'asphalte immenses peints en bandes de couleurs vives** : rose-magenta, orange, turquoise, bleu
  roi, violet, avec vibreurs **blanc et magenta** (t 10–58, t 70–78). C'est le décor principal.
- Terrain **plat et nu**, aucun arbre, sable invisible la nuit au-delà des clôtures.
- Bâtiment des stands et tribune éclairés en **violet-bleu** au départ (t 2, t 22, t 82).
- Légère brume lumineuse autour des projecteurs.

## Mesures

- Relief du jeu : 0 à 4,1 m (`lib/relief-data.js`, OpenF1) : plat.
- Pas d'extraction OSM faite : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `desert` (« sable, palmiers »), mais hors `live` : décor d'avant (herbe et pins). **Pas de nuit** dans le jeu.

## Écarts probables, par impact (à confirmer par capture)

1. **Nuit et projecteurs** : le jeu est de jour.
2. **Dégagements peints multicolores** (magenta, orange, turquoise, bleu) sur des centaines de mètres : la signature
   du circuit.
3. **Herbe et pins** au lieu d'un sol nu ; les palmiers du cadre `desert` ne se voient pas depuis la piste
   (estimation).
4. **Stands et tribune éclairés** en violet-bleu.
5. Brume lumineuse (estimation : effet de la caméra autant que de l'air).
