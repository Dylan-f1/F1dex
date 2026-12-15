# Interlagos (São Paulo) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/interlagos-2025/`
(une image toutes les 4 s, t 2 à 74) et `design/2026-12-14/references/outils/ob-interlagos.png`.

## Sources

- Onboard pole 2025 (Norris, 1:09.511), chaîne officielle F1 : https://www.youtube.com/watch?v=4Z3y6mYDJgM
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 1,1 s environ.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Autódromo de Interlagos » : 94 fichiers directs (CC BY 3.0 et CC BY 4.0 surtout, 3 domaine public). Sous-catégories : « S do Senna », « Autódromo José Carlos Pace circuit maps », une par Grand Prix. Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/interlagos.js` (cadre `urban`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- Circuit dans une **cuvette** à flanc de colline, la piste descend après le départ puis remonte vers la ligne droite
  (t 6–14, t 62–74).
- **Tours d'habitation** de la ville, hautes et fines, au-dessus des arbres à l'horizon (t 22, t 42, t 58).
- Vibreurs et dégagements peints **vert, jaune et bleu** (couleurs du Brésil), très présents (t 10, t 22, t 34,
  t 42, t 54).
- **Talus de terre rouge** et végétation tropicale, quelques palmiers (t 18, t 42).
- Grandes tribunes couvertes sur la ligne droite, grillages hauts (t 2, t 70–74).
- Ciel gris et couvert, lumière plate (tout le tour).

## Mesures

- Relief du jeu : 0 à 42,7 m (`lib/relief-data.js`, OpenF1).
- Pas d'extraction OSM faite (hauteur des tours voisines) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `urban` (« rues d'une ville : murs, immeubles »), mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Couleurs vert, jaune et bleu** des vibreurs et dégagements : l'identité du lieu.
2. **Tours d'habitation à l'horizon**, pas au ras de la piste : le cadre `urban` (murs et immeubles collés) ne
   correspond pas ; c'est un circuit permanent dans la ville (estimation).
3. **La cuvette** : talus et tribunes qui montent autour de la piste.
4. **Terre rouge** et végétation tropicale au lieu de pins.
5. **Ciel couvert**, lumière plate.
