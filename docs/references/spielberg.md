# Spielberg : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/spielberg-2025/`
(une image toutes les 4 s, t 2 à 70) et `design/2026-12-14/references/outils/ob-spielberg.png`.

## Sources

- Onboard pole 2025 (Norris, 1:03.971), chaîne officielle F1 : https://www.youtube.com/watch?v=nEWdQ4QeF5w
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Red Bull Ring » : 34 fichiers directs (CC BY 4.0 et CC BY-SA 4.0 surtout, aucun CC0). Sous-catégories : « Red Bull Ring circuit maps », « A1 Ring Circuit », « Österreichring », « Red Bull Ring Welcome Center ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/spielberg.js` (cadre `forest`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Cirque de montagnes** couvertes de **forêts de conifères** sombres, tout autour et sur tous les horizons
  (t 10–18, t 26, t 38–46).
- **Prairies vertes en pente** à l'intérieur du circuit, la piste monte franchement vers le premier virage (t 6–10).
- **Tribunes sur talus** herbeux, pleines (t 22, t 58), grande tribune couverte au départ (t 2, t 66).
- Dégagements d'asphalte très larges peints en **bandes rouge, blanc et bleu-violet**, avec des **bandes de
  gravier** beige à l'extérieur (t 18, t 22, t 46–50, t 58–62).
- Ciel bleu à cumulus, lumière vive d'été.

## Mesures

- Relief du jeu : 0 à 63,3 m (`lib/relief-data.js`, OpenF1) : la piste monte déjà.
- Pas d'extraction OSM faite : à faire (tribunes, forêts).

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `forest`, mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Montagnes à l'horizon** : le cirque alpin fait le lieu ; un horizon plat le perd ; d'après `lib/terrain.js`, le sol
   devient plat au-delà de 140 m de la piste (ciel non vérifié).
2. **Prairies en pente** à l'intérieur, forêt seulement sur les reliefs lointains : pas de pins au bord de la piste.
3. **Dégagements peints rouge, blanc et bleu** très larges, bandes de gravier.
4. **Tribunes sur talus** et tribune couverte du départ.
5. Lumière vive d'été et ciel à cumulus (estimation).
