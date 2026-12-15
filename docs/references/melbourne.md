# Melbourne (Albert Park) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 2). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/melbourne-2025/`
(une image toutes les 4 s, t 2 à 82) et `design/2026-12-14/references/outils/ob-melbourne.png`.

## Sources

- Onboard pole 2025 (Norris, 1:15.096), chaîne officielle F1 : https://www.youtube.com/watch?v=DwEPWRAFcn0
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s. L'image de t 38 est
  abîmée (artefacts de compression).
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Albert Park and Lake » : 48 fichiers directs (CC BY-SA 4.0 surtout, 11 dans le domaine public, dont « Albert Park Lake & Melbourne City Skyline.jpg ») ; sous-catégorie « Melbourne Grand Prix Circuit » : 8 fichiers directs (CC BY-SA surtout), plus une sous-catégorie par Grand Prix. Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/melbourne.js` (cadre `park`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Routes de parc** : asphalte large avec marquages routiers blancs de la circulation normale (t 22–26, t 50–54).
- **Murs de béton** proches gainés de bâches, surmontés de **grillages** continus (t 10–14, t 34, t 46, t 62–74).
- **Eucalyptus** et grands arbres clairsemés, quelques **palmiers** (t 18, t 42, t 50).
- **Gratte-ciel du centre de Melbourne** à l'horizon (t 6, t 22, t 82).
- Un bâtiment ancien en **brique rouge** au bord du parc (t 22) : à identifier.
- Bandes d'herbe étroites entre piste et murs ; dégagements peints (vert, rouge et jaune) aux virages (t 30, t 58).
- Tribunes couvertes et passerelles au départ (t 2, t 74–78).

## Mesures

- Relief du jeu : 0 à 2,4 m (`lib/relief-data.js`, OpenF1) : plat, comme le parc.
- Pas d'extraction OSM faite (lac, distance aux tours du centre) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `park` (« parc autour d'un lac »), mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Murs et grillages au ras de la piste** : c'est un circuit en ville, plus proche de Monaco que d'un circuit
   permanent ; le décor d'avant n'a pas de murs.
2. **Ligne d'horizon** des tours du centre : le repère qui situe le lieu ; absente.
3. **Eucalyptus et palmiers** au lieu de pins.
4. **Marquages routiers** sur l'asphalte (routes ouvertes le reste de l'année).
5. **Lac** : le cadre `park` le prévoit, l'onboard ne le montre presque pas depuis la piste (estimation : surtout
   visible depuis certaines tribunes).
