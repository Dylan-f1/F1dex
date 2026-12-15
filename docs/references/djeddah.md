# Djeddah (corniche) : références réelles et écarts avec le jeu

Recherche du 2026-12-14, format court (vague 1). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/djeddah-2025/` et
`design/2026-12-14/references/outils/ob-djeddah.png`.

## Sources

- Onboard pole 2025 (Verstappen, 1:27.294), chaîne officielle F1 : https://www.youtube.com/watch?v=yArPBLg2ZKI
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 3 s.
- Wikimedia Commons : la catégorie « Jeddah Corniche Circuit » n'existe pas sous ce nom (0 élément). Photos déjà lues
  pour le jeu : voir `lib/circuits/djeddah.js`.

## Ce que montre l'onboard (relevé à 4 s près)

- **Course de nuit** sous projecteurs, lumière blanche sur la piste, fond sombre.
- Enchaînement très rapide de courbes entre **murs de béton** rapprochés, gainés de bâches (jaune, violet, bleu, vert),
  **grillage continu** au-dessus.
- **Vibreurs vert et blanc** (t 14, t 26, t 46, t 82) et quelques dégagements peints en couleurs vives (jaune, turquoise).
- Peu de bâtiments visibles depuis la caméra basse : le décor « vu de la voiture » est surtout murs, grillages, lumière.
- La mer n'est pas lisible sur ces images.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `urban` (discutable, noté dans le fichier du circuit : côté terre, surtout des terrains vagues), hors `live` ; tours
vert d'eau, crème et blanc, 5 à 18 étages ; aucun repère. **Pas de nuit.** Mer et lagune proposées, pas construites.

## Écarts probables, par impact (à confirmer par capture)

1. **Nuit et projecteurs** : le jeu est de jour.
2. **Murs de béton rapprochés + grillage continu** : c'est presque tout ce qu'on voit en vrai.
3. **Vibreurs vert et blanc** : couleurs propres au circuit (le jeu met du rouge et blanc partout, à vérifier).
4. Ville dense de tours probablement surreprésentée par rapport à la réalité (terrains vagues côté terre).
5. Mer et lagune absentes.
