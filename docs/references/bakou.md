# Bakou : références réelles et écarts avec le jeu

Recherche du 2026-12-14, format court (vague 1). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/bakou-2025/` et
`design/2026-12-14/references/outils/ob-bakou.png`.

## Sources

- Onboard pole 2025 (Verstappen, 1:41.117), chaîne officielle F1 : https://www.youtube.com/watch?v=eRWzYPUJsvc
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté ≈ temps vidéo − 4,8 s.
- Wikimedia Commons : la catégorie « Baku City Circuit » n'existe pas sous ce nom (0 élément) ; à chercher sous un autre
  nom. Photos déjà lues pour le jeu : « Baku Walled City.jpg » (CC BY 4.0), voir `lib/circuits/bakou.js`.

## Ce que montre l'onboard (relevé à 4 s près)

- **Course de jour**, lumière douce, ciel voilé.
- Très larges avenues à plusieurs voies, **marquages routiers** visibles (lignes, flèches) ; longues lignes droites
  (t 10–26, t 86–110).
- **Murs de béton** gainés de bâches (bleu, violet, blanc, rouge), **grillage continu** au-dessus.
- Vibreurs rouge et blanc, dégagements peints (rouge et blanc, vert) aux virages lents (t 42, t 62, t 82).
- Tribune pleine au bout d'une ligne droite (t 82).
- La section étroite de la vieille ville (virages 8 à 12) n'est **pas lisible** sur les images à 4 s : à capturer de
  près (vers t 35 à t 50 en temps vidéo, **estimation** : virages 8 à 12 entre 30 et 45 s de tour environ).

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `urban`, hors `live` ; pierre calcaire, 3 à 6 étages (jusqu'à 10), façades à volets (`riviera`, limite notée : la
pierre de Bakou n'a pas de volets) ; aucun repère. Remparts proposés, pas construits.

## Écarts probables, par impact (à confirmer par capture)

1. **Remparts et section étroite de la vieille ville** : absents (le repère le plus reconnaissable du circuit).
2. **Murs de béton + grillage** au lieu d'une glissière de ville.
3. Immeubles du front de mer et tours modernes (Flame Towers, visibles sur les vues TV, **non vues** sur ces images) :
   à vérifier.
4. Largeur des avenues et marquages routiers.
5. Bâches pleine longueur.
