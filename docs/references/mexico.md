# Mexico (Hermanos Rodríguez) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/mexico-2025/`
(une image toutes les 4 s, t 2 à 82) et `design/2026-12-14/references/outils/ob-mexico.png`.

## Sources

- Onboard pole 2025 (Norris, 1:15.586), chaîne officielle F1 : https://www.youtube.com/watch?v=1ML-7FvHcYk
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 1,5 s environ.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Autódromo Hermanos Rodríguez » : 38 fichiers directs (11 CC0, CC BY 3.0 ensuite). Sous-catégories : « Foro Sol » (le stade), « … circuit maps », une par Grand Prix. Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/mexico.js` (cadre `urban`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Le stade** : tribunes hautes qui entourent la piste des deux côtés (t 66–78). Que ce soit un ancien stade de
  baseball relève de la connaissance générale, non vérifiée ici.
- **Très longue ligne droite** du départ bordée de tribunes et de murs (t 2–14).
- Circuit **dans un parc plat** : grands arbres épars au-dessus des murs (t 10–14, t 50), pelouses entre piste et murs.
- **Murs de béton** et grillages dans le deuxième secteur (t 34, t 54–58).
- Vibreurs **vert, blanc et rouge** et dégagements peints **vert** (t 2, t 14, t 22, t 54).
- Lumière de fin d'après-midi, soleil bas en face par endroits (t 24–38), air légèrement voilé.

## Mesures

- Relief du jeu : 0 à 2,6 m (`lib/relief-data.js`, OpenF1) : plat.
- Pas d'extraction OSM faite (dimensions du stade) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `urban` (« rues d'une ville : murs, immeubles »), mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Le stade** que la piste traverse : le repère du circuit ; absent.
2. **Tribunes et murs** le long de la ligne droite du départ.
3. Le cadre `urban` prévoit des **immeubles au ras de la piste** : la réalité est un parc avec des tribunes ; la ville
   est loin : écart entre le cadre choisi et la réalité, à trancher par Dylan.
4. **Grands arbres épars** au lieu de pins.
5. **Vibreurs tricolores** et dégagements verts.
