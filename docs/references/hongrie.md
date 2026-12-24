# Hongrie (Hungaroring) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/hongrie-2025/`
(une image toutes les 4 s, t 2 à 86) et `design/2026-12-14/references/outils/ob-hongrie.png`.

## Sources

- Onboard pole 2025 (Leclerc, 1:15.372), chaîne officielle F1 : https://www.youtube.com/watch?v=t0STbmZj1pM
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 5,8 s environ.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Hungaroring » : 94 fichiers directs (CC BY-SA 4.0 surtout, 3 CC0). Sous-catégories : « Hungaroring circuit maps », courses. Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/hongrie.js` (cadre `plain`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- Circuit dans une **cuvette** : pentes herbeuses tout autour, la piste descend et remonte (t 10, t 34–42, t 58–70).
- **Herbe sèche jaune-vert** sur les talus, en plein été (t 34–58).
- **Arbres feuillus et buissons** épars sur les collines, pas de forêt continue (t 26–30, t 50–58).
- **Spectateurs sur les talus** et tribunes couvertes au départ et au premier virage (t 2, t 42, t 70–86).
- Vibreurs **rouge et blanc**, dégagements peints **vert et bleu** (t 30, t 66).
- Ciel blanc et lumineux, lumière diffuse.

## Mesures

- Relief du jeu : 0 à 34,7 m (`lib/relief-data.js`, OpenF1).
- Pas d'extraction OSM faite : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `plain` (« terrain dégagé »), mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **La cuvette** : talus qui montent de tous côtés et ferment la vue ; un terrain plat ne la rend pas.
2. **Herbe sèche** jaune-vert d'été au lieu d'un vert franc.
3. **Feuillus et buissons épars** au lieu de pins.
4. **Public sur les talus** et tribunes du départ.
5. **Dégagements peints vert et bleu**.
