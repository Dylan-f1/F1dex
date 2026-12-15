# Abou Dhabi (Yas Marina) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/abou-dhabi-2025/`
(une image toutes les 4 s, t 2 à 90) et `design/2026-12-14/references/outils/ob-abou-dhabi.png`.

## Sources

- Onboard pole 2025 (Verstappen, 1:22.207), chaîne officielle F1 : https://www.youtube.com/watch?v=_cc-TFhBZSw
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Yas Marina Circuit » : 29 fichiers directs (CC BY-SA surtout, aucun CC0). Une sous-catégorie par Grand Prix, « … circuit maps ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/abou-dhabi.js` (cadre `desert`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Séance de nuit** : ciel noir, **projecteurs** sur mâts tout autour (tout le tour).
- Dégagements d'asphalte peints **turquoise** avec vibreurs **rouge et blanc** (t 10, t 18–30, t 46, t 62, t 82).
- **Pelouse verte** irriguée à certains endroits (t 14, t 26), pas de sable visible depuis la piste.
- **Tribunes** couvertes et grandes structures éclairées ; dernier secteur entre **murs et bâtiments** (hôtel,
  marina : à identifier) avec bandes de couleur (t 66–86).
- Bâtiment des stands et passerelle éclairés à l'arrivée (t 2, t 86).
- Image légèrement brumeuse autour des lumières.

## Mesures

- Relief du jeu : 0 à 10,9 m (`lib/relief-data.js`, OpenF1).
- Pas d'extraction OSM faite (hôtel au-dessus de la piste, marina) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `desert` (« sable, palmiers »), mais hors `live` : décor d'avant (herbe et pins). **Pas de nuit** dans le jeu.

## Écarts probables, par impact (à confirmer par capture)

1. **Nuit et projecteurs** : le jeu est de jour.
2. **Dégagements turquoise** et vibreurs rouge et blanc.
3. **Hôtel et marina** du dernier secteur, murs au ras de la piste : repères du lieu, non identifiés précisément sur
   ces images (à capturer de près).
4. **Pins** sans rapport avec le lieu ; la pelouse verte, elle, existe.
5. Le cadre `desert` (sable) ne se voit presque pas depuis la piste (estimation).
