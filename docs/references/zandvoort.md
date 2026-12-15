# Zandvoort : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/zandvoort-2025/`
(une image toutes les 4 s, t 2 à 82) et `design/2026-12-14/references/outils/ob-zandvoort.png`.

## Sources

- Onboard pole 2025 (Piastri, 1:08.662), chaîne officielle F1 : https://www.youtube.com/watch?v=QGIEhlHEUKI
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 5,8 s environ.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Circuit Zandvoort » : 17 fichiers directs (4 domaine public, 3 CC0, CC BY-SA ensuite). Sous-catégories : par année, par photographe, « Circuit Park Zandvoort circuit maps ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/zandvoort.js` (cadre `plain`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Dunes de sable** couvertes d'oyats et de broussailles basses, qui montent derrière les clôtures (t 2, t 26,
  t 34, t 50, t 70).
- **Virages relevés** : la piste penche franchement dans le virage Hugenholtz et le dernier virage (t 10–14, t 74–78).
- **Public en orange** sur les dunes et dans des tribunes provisoires très hautes (t 6, t 42, t 58).
- Vibreurs **orange et blanc** (t 22, t 46, t 58), bacs à gravier clairs (t 58), dégagements d'asphalte peints bleu
  (t 38).
- Ciel bleu à nuages, lumière d'été franche ; la mer n'est pas visible depuis la piste sur ces images.
- Presque **aucun arbre** ; quelques buissons sur les dunes.

## Mesures

- Relief du jeu : 0 à 8,6 m (`lib/relief-data.js`, OpenF1). Le **dévers** n'est pas modélisé : le relief est une
  altitude de la ligne centrale, et le « dévers » de `lib/car-physics.js` n'est que la pente longitudinale vue de
  biais quand la voiture n'est pas dans l'axe (`groundUnder`, `lib/car-drive.js`).
- Pas d'extraction OSM faite (dunes, tribunes) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `plain`, mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Les dunes** de sable et d'oyats autour de la piste, au lieu d'une pelouse plate.
2. **Virages relevés** (Hugenholtz, dernier virage) : signature du circuit ; absents (la piste du jeu n'a pas de pente
   transversale, d'après le code).
3. **Pas de pins** : quasiment pas d'arbres sur place.
4. **Tribunes hautes et foule orange** sur les dunes.
5. **Vibreurs orange et blanc**.
