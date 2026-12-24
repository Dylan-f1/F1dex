# Sakhir (Bahreïn) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/sakhir-2025/`
(une image toutes les 4 s, t 2 à 94) et `design/2026-12-14/references/outils/ob-sakhir.png`.

## Sources

- Onboard pole 2025 (Piastri, 1:29.841), chaîne officielle F1 : https://www.youtube.com/watch?v=9eqwVgd65Fc
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Bahrain International Circuit » : 21 fichiers directs (CC BY-SA 4.0 surtout ; 1 CC0, 1 domaine public dont « Bahrain International Circuit before the F1 race - 2024.jpg »). Une sous-catégorie par Grand Prix. Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/sakhir.js` (cadre `desert`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Course de nuit** : ciel noir, **projecteurs blancs** sur mâts tout autour, en rangées serrées (tout le tour).
- Sol de **sable beige** au-delà des dégagements, très peu de végétation ; herbe verte seulement le long de la ligne
  droite des stands (t 2–10, t 90–94).
- **Dégagements d'asphalte immenses**, peints **bleu**, **jaune** et rouge-blanc (t 34–38, t 54–58, t 66–74).
- **Tour illuminée en bleu** (bâtiment de direction de course, à identifier) au-dessus des tribunes (t 6–14).
- Tribunes à toits clairs et bâtiment des stands éclairés au départ (t 2, t 86–94).
- Terrain plat, horizon dégagé : les lumières font tout le décor.

## Mesures

- Relief du jeu : 0 à 16,4 m (`lib/relief-data.js`, OpenF1).
- Pas d'extraction OSM faite (tour, tribunes) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `desert` (« sable, palmiers »), mais hors `live` : décor d'avant (herbe et pins). **Pas de nuit** dans le jeu.

## Écarts probables, par impact (à confirmer par capture)

1. **Nuit et projecteurs** : tout le caractère de la séance de pole ; le jeu est de jour.
2. **Sable beige** au lieu d'herbe, et **pas de pins** ; les palmiers prévus par le cadre `desert` ne se voient
   presque pas depuis la piste (estimation).
3. **Dégagements peints bleu et jaune**, très larges.
4. **Tour éclairée** et tribunes du départ : absentes.
5. Herbe verte limitée à la ligne droite des stands.
