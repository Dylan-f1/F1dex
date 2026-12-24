# Suzuka : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 2). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/suzuka-2025/`
(une image toutes les 4 s, t 2 à 94) et `design/2026-12-14/references/outils/ob-suzuka.png`.

## Sources

- Onboard pole 2025 (Verstappen, 1:26.983), chaîne officielle F1 : https://www.youtube.com/watch?v=puWsv5-4ELg
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons, catégorie « Suzuka Circuit » : 111 fichiers directs (CC BY 3.0 surtout ; 9 en CC0 dont
  « Suzuka Circuit GP Square.JPG », « SUZUKA CIRCUIT R-BOX.jpg », « SUZUKA CIRCUIT S-BOX.jpg »). Sous-catégories :
  « Motopia (Suzuka) » (le parc d'attractions et sa grande roue), « Chicane », « Hairpin », « Aerial photographs of
  Suzuka Circuit », « Suzuka Circuit facilities ».
- Fichier du jeu : `lib/circuits/suzuka.js` (cadre `forest`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Herbe sèche jaune-brun** (saison : course au printemps d'après la connaissance générale, non vérifiée ici) sur les talus et dégagements, pas de vert franc (t 10–34, t 66–70).
- **Collines basses boisées** derrière le circuit, arbres feuillus et conifères mêlés (t 14, t 22, t 66–70).
- Lumière de **fin d'après-midi** : soleil bas et doré, longues ombres, ciel voilé (tout le tour).
- **Glissières métalliques à trois lisses** le long des S et de Degner (t 30, t 70–74), avec grillages hauts.
- Vibreurs **rouge et blanc** ; dégagements d'asphalte peints **vert, blanc et bleu** (t 14, t 38, t 58, t 82).
- **Grande roue** du parc d'attractions visible à gauche sur la ligne droite d'arrivée (t 82).
- Tribune principale très longue et pleine au départ, panneaux continus le long du muret (t 2, t 86–94).
- Le pont du croisement en huit n'est pas lisible sur ces images à 4 s d'intervalle (à capturer à part).

## Mesures

- Relief du jeu : 0 à 40,1 m sur le tour (`lib/relief-data.js`, OpenF1).
- Pas d'extraction OSM faite pour Suzuka : à faire pour le pont du croisement et la grande roue.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `forest`, mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Couleur du sol** : herbe sèche jaune-brun au lieu d'un vert de pelouse.
2. **Le pont du croisement** (circuit en huit) et **la grande roue** : les deux repères qui disent « Suzuka » ; absents.
3. **Glissières à trois lisses** et grillages hauts le long des S.
4. **Collines boisées basses** en arrière-plan, pas une forêt dense au bord de la piste.
5. **Lumière basse et dorée** de fin d'après-midi (estimation : dépend de l'heure de la séance).
