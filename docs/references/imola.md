# Imola : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/imola-2025/`
(une image toutes les 4 s, t 2 à 86) et `design/2026-12-14/references/outils/ob-imola.png`.

## Sources

- Onboard pole 2025 (Piastri, 1:14.670), chaîne officielle F1 : https://www.youtube.com/watch?v=ccWPAckvLPk
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 4 s environ. La vidéo existe
  (Grand Prix d'Émilie-Romagne 2025).
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Autodromo Enzo e Dino Ferrari » : 50 fichiers directs (25 dans le domaine public, surtout des photos anciennes ; CC BY-SA 4.0 ensuite). Sous-catégories utiles : « Imola pit building », « Imola Racetrack Tower », « Autodromo Enzo e Dino Ferrari turns », « … circuit maps ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/imola.js` (cadre `forest`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Parc arboré** : grands feuillus et **pins parasols** (houppier plat en ombrelle) au-dessus de la piste (t 10–18,
  t 42, t 54–58).
- **Talus herbeux** couverts de spectateurs, à flanc de colline (t 22, t 30, t 66).
- **Maisons de la ville** juste derrière les grillages : façades jaunes et ocre, toits de tuiles (t 42, t 70).
- Vibreurs **vert, blanc et rouge** ; dégagements peints **vert** (t 2, t 18, t 26, t 58, t 74).
- Ciel bleu franc, soleil fort, ombres nettes (tout le tour).
- Stands et grande tribune vitrée sur la ligne droite, passerelle au-dessus de la piste (t 6, t 82–86).

## Mesures

- Relief du jeu : 0 à 34,3 m (`lib/relief-data.js`, OpenF1).
- Pas d'extraction OSM faite : à faire (maisons, tribunes).

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `forest`, mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Forme des arbres** : feuillus et pins parasols, pas des pins coniques ; c'est la silhouette qui dit « Italie ».
2. **Les maisons de la ville** collées au circuit (ocre, tuiles) : absentes.
3. **Talus herbeux** en pente avec le public, au lieu d'un terrain plat.
4. **Vibreurs tricolores** et dégagements verts.
5. **Stands, tribune vitrée et passerelle** du départ : absents.
