# Montréal (circuit Gilles-Villeneuve) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/montreal-2025/`
(une image toutes les 4 s, t 2 à 74) et `design/2026-12-14/references/outils/ob-montreal.png`.

## Sources

- Onboard pole 2025 (Russell, 1:10.899), chaîne officielle F1 : https://www.youtube.com/watch?v=-Ya90uFjYEE
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Circuit Gilles Villeneuve » : 30 fichiers directs (CC BY 2.0 et CC BY-SA 4.0 surtout, aucun CC0). Une sous-catégorie par Grand Prix, « … circuit maps ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/montreal.js` (cadre `park`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Murs de béton** au ras de la piste sur une grande partie du tour, gainés de bâches, **grillages** au-dessus
  (t 10–18, t 30, t 50–62, t 70–74).
- **Grands feuillus** serrés derrière les murs ; ombre tachetée des arbres sur l'asphalte (t 22–30, t 42).
- Bandes d'herbe étroites entre piste et murs à certains endroits (t 10, t 38, t 46).
- Vibreurs **rouge et blanc** (t 38, t 66) ; peu de dégagements peints.
- **Tribunes provisoires** hautes et pleines aux épingles et au départ (t 6, t 46–50, t 70).
- Bâtiment des stands bas et long à gauche sur la ligne droite (t 70–74). Soleil fort, ciel bleu.
- Le bassin olympique et la ville ne sont pas visibles sur ces images (à vérifier en capture plus serrée).

## Mesures

- Relief du jeu : 0 à 5,1 m (`lib/relief-data.js`, OpenF1) : plat (île).
- Pas d'extraction OSM faite (bassin olympique, biosphère) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `park` (« parc autour d'un lac ou d'un bassin »), mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Murs et grillages au ras de la piste** : un circuit semi-urbain ; absents du décor d'avant.
2. **Feuillus serrés** et ombre tachetée au lieu de pins.
3. **Tribunes provisoires** aux épingles et au départ.
4. **Mur de la dernière chicane** (connaissance générale, non vérifiée ici) : non identifié sur ces images.
5. **Bassin** prévu par le cadre `park` : présent dans la réalité mais peu visible depuis la piste (estimation).
