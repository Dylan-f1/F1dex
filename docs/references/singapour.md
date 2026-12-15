# Singapour (Marina Bay) : références réelles et écarts avec le jeu

Recherche du 2026-12-14, format court (vague 1). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/singapour-2025/`
(une image toutes les 4 s) et `design/2026-12-14/references/outils/ob-singapour.png`.

## Sources

- Onboard pole 2025 (Russell, 1:29.158), chaîne officielle F1 : https://www.youtube.com/watch?v=UsYE6ctkLEg
  (regardée seulement). Timecodes en secondes vidéo (`&t=<secondes>s`) ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons, catégorie « Marina Bay Street Circuit » : 60 éléments (photos par année 2008–2025, tribunes,
  dernier virage, voie des stands, vue SkySat CC BY-SA). **Pas encore triées par licence** : à faire avant usage.
- Fichier du jeu : `lib/circuits/singapour.js` (profil de ville, Singapore Flyer, hors `live`).

## Ce que montre l'onboard (relevé à 4 s près)

- **Course de nuit** sous éclairage artificiel : rangées de projecteurs sur mâts le long de la piste, lumière blanche et
  uniforme sur l'asphalte, fond noir au-dessus (t 2–90).
- **Murs de béton** des deux côtés, gainés de bâches de couleur (jaune, vert, bleu, rouge, blanc), avec **grillage
  anti-débris continu** au-dessus (t 2–94).
- Larges avenues à plusieurs voies avec leurs marquages blancs (t 10, t 66).
- Un passage sombre et couvert (t 38) : tronçon **sous une tribune** (lequel exactement : à identifier).
- Tribunes et structures d'accueil hautes à plusieurs endroits (t 58 : grand bandeau bleu au-dessus de la piste).
- Gratte-ciel éclairés visibles au-dessus des murs au départ (t 2–6).

## Le jeu aujourd'hui (d'après le code, aucune capture faite)

Cadre `urban`, hors `live` (décor générique tant que Dylan n'a pas validé) ; palette de tours vitrées bleu-gris,
6 à 22 étages, jusqu'à 44 ; Singapore Flyer (roue de 150 m) vers s 4520 à gauche. **Pas de nuit** (proposé, pas construit).
Les captures du 2026-12-06 ont été faites dans une copie supprimée : **rien à comparer à l'image**.

## Écarts probables, par impact (à confirmer par capture)

1. **Nuit et projecteurs** : tout le caractère du lieu ; le jeu est de jour.
2. **Murs de béton + grillage continu** au lieu d'une glissière de ville (à vérifier sur ce qu'affiche le cadre `urban`).
3. **Passage sous la tribune** (t 38) : absent.
4. **Bâches pleine longueur** de couleurs franches.
5. **Gratte-ciel éclairés** au-dessus des murs : le jeu a des tours, mais de jour et sans lumière.

## Mesurable / à mesurer

- Hauteur des murs et des grillages : `[À FOURNIR]` (photo avec repère d'échelle).
- Écartement des mâts d'éclairage : à relever sur l'onboard (nombre de mâts par seconde × vitesse), pas fait.
