# Shanghai : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/shanghai-2025/`
(une image toutes les 4 s, t 2 à 98) et `design/2026-12-14/references/outils/ob-shanghai.png`.

## Sources

- Onboard pole 2025 (Piastri, 1:30.641), chaîne officielle F1 : https://www.youtube.com/watch?v=MPFukXWjzDw
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Shanghai International Circuit » : 29 fichiers directs (CC BY-SA 2.0 et CC BY 2.0 surtout, 4 dans le domaine public dont deux vues Landsat 2022). Sous-catégories : « … circuit maps », « Events at the Shanghai International Circuit ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/shanghai.js` (cadre `plain`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Ciel blanc laiteux, brume** ; soleil bas en face au départ et à l'arrivée, image éblouie (t 2–6, t 90–98).
- Terrain **plat**, herbe **sèche jaune-brun** et **bacs à sable** clairs à l'extérieur des virages (t 22–26,
  t 46–50, t 70–74).
- **Tribune principale** géante et de grandes structures au-dessus de la ligne droite des stands, visibles au loin
  (t 34, t 86) ; les « ailes » suspendues relèvent de la connaissance générale, à confirmer sur une capture serrée.
- **Ligne de tours** de la ville à l'horizon, dans la brume (t 38–42).
- Vibreurs **rouge et blanc** ; dégagements d'asphalte peints **violet et bleu** (t 30, t 62) et **vert** (t 66).
- Presque **aucun arbre** près de la piste ; grillages continus devant les tribunes.

## Mesures

- Relief du jeu : 0 à 6,9 m (`lib/relief-data.js`, OpenF1).
- Pas d'extraction OSM faite (dimensions de la tribune et des ailes) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `plain`, mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Tribune principale et ses structures** au-dessus de la ligne droite (à confirmer de près) : le repère unique du circuit ; absent.
2. **Les pins** : le lieu n'a presque pas d'arbres.
3. **Sol sec jaune-brun et bacs à sable** au lieu d'une pelouse verte.
4. **Ciel brumeux** et horizon de tours voilées.
5. **Dégagements peints violet, bleu et vert**.
