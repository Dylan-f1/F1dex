# Miami : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/miami-2025/`
(une image toutes les 4 s, t 2 à 94) et `design/2026-12-14/references/outils/ob-miami.png`.

## Sources

- Onboard pole 2025 (Verstappen, 1:26.204), chaîne officielle F1 : https://www.youtube.com/watch?v=UrjQlZEgW1M
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 4 s environ.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Miami International Autodrome » : 3 fichiers directs (1 CC0, 1 CC BY 4.0, 1 CC BY-SA 4.0) ; sous-catégories « Miami Grand Prix » et « … circuit maps ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/miami.js` (cadre `urban`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Murs de béton** des deux côtés presque tout le tour, gainés de bâches de couleur, avec **grillages** au-dessus
  (t 6–94). Circuit tracé autour d'un stade (connaissance générale, non vérifiée ici).
- Dégagements et bandes d'asphalte peints **turquoise** (couleur dominante du lieu, t 6–22, t 34, t 90) ; vibreurs
  **orange et blanc** (t 2, t 14, t 26, t 94).
- **Palmiers** au-dessus des murs (t 26–30, t 42, t 86).
- **Tribunes** hautes, provisoires, et de très grandes tribunes au loin (t 26, t 50–54 : le stade, à confirmer).
- Bâtiments bas et clairs (hospitalités) derrière les grillages ; ciel gris-bleu humide.

## Mesures

- Relief du jeu : 0 à 2,9 m (`lib/relief-data.js`, OpenF1) : plat.
- Pas d'extraction OSM faite (stade, parkings) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `urban` (« rues d'une ville : murs au ras de la piste, immeubles »), mais hors `live` : décor d'avant (herbe et
pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Murs et grillages au ras de la piste** : absents du décor d'avant.
2. **Turquoise** des dégagements et orange des vibreurs : la signature de couleur du lieu.
3. **Le stade** (à confirmer sur une capture serrée) et ses tribunes : absent.
4. **Palmiers** au lieu de pins.
5. Le cadre `urban` prévoit des **immeubles** : il n'y en a pas près de la piste sur l'onboard, seulement des
   bâtiments bas et le stade : écart entre le cadre choisi et la réalité, à trancher par Dylan.
