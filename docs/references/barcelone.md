# Barcelone (Montmeló) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/barcelone-2025/`
(une image toutes les 4 s, t 2 à 78) et `design/2026-12-14/references/outils/ob-barcelone.png`.

## Sources

- Onboard pole 2025 (Piastri, 1:11.546), chaîne officielle F1 : https://www.youtube.com/watch?v=pZnBbzUuJmQ
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Circuit de Catalunya » : 165 fichiers directs (CC BY-SA 4.0 surtout, 3 dans le domaine public). Sous-catégories : « … circuit maps », monuments, Grands Prix moto. Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/barcelone.js` (cadre `plain`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Collines et montagnes** à l'horizon (t 34, t 66–70), terrain vallonné autour du circuit.
- **Pins méditerranéens** épars (houppier arrondi) et quelques cyprès, sur des talus de **terre et herbe sèches**
  beige-brun (t 18–26, t 42, t 66–70).
- **Tribunes immenses** à flanc de talus, pleines, sur la ligne droite et autour du stade final (t 2, t 10, t 62,
  t 74–78).
- Vibreurs **rouge et blanc** très larges, dégagements peints **rouge**, **bleu** (t 14) et **vert et jaune** (t 42).
- Ciel couvert, lumière rosée de fin de journée (estimation).

## Mesures

- Relief du jeu : 0 à 29,6 m (`lib/relief-data.js`, OpenF1).
- Pas d'extraction OSM faite : à faire (tribunes).

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `plain` (« terrain dégagé »), mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Talus secs beige-brun** et collines à l'horizon, au lieu d'une pelouse plate : le cadre `plain` sous-estime le
   relief autour.
2. **Tribunes géantes** sur talus le long de la ligne droite : absentes.
3. **Pins arrondis méditerranéens** épars, pas des pins coniques serrés.
4. **Dégagements peints rouges** et vibreurs larges.
5. **Montagnes** en arrière-plan.
