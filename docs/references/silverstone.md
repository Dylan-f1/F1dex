# Silverstone : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 2). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/silverstone-2025/`
(une image toutes les 4 s, t 2 à 90) et `design/2026-12-14/references/outils/ob-silverstone.png`.

## Sources

- Onboard pole 2025 (Verstappen, 1:24.892), chaîne officielle F1 : https://www.youtube.com/watch?v=ooeujTa2-k8
  (regardée seulement). Timecodes en secondes vidéo (`&t=<secondes>s`) ; chrono incrusté = temps vidéo − 2,2 s.
- Wikimedia Commons, catégorie « Silverstone Circuit » : 406 fichiers directs, surtout CC BY-SA 2.0 (256) et CC BY 2.0
  (56) ; très peu de CC0. Sous-catégories utiles : « Silverstone Wing » (3), « Aerial photographs of Silverstone
  Circuit » (8), « Silverstone Circuit circuit maps ». Pas encore triées photo par photo.
- OpenStreetMap (API 0.6, boîte −1.035,52.060,−1.000,52.085), lu le 2026-12-15, pour mesurer seulement.
- Fichier du jeu : `lib/circuits/silverstone.js` (cadre `plain`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- Terrain **plat et ouvert**, ciel gris-blanc couvert, horizon bas et lointain partout (tout le tour).
- **Dégagements très larges** : bande d'asphalte puis herbe rase avant les clôtures (t 10–14, t 38–46, t 66–74).
- Vibreurs rouge et blanc à plots, avec des **bandes peintes vertes et bleues** sur certains dégagements d'asphalte
  (t 2, t 46–50, t 62, t 86), et une zone mauve (t 58).
- **Tribunes basses et longues**, couvertes, pleines de monde, souvent loin de la piste derrière le dégagement
  (t 18–22, t 34, t 74–82).
- **Le Wing** (bâtiment des stands, toit ondulé blanc) visible à droite au loin vers t 42.
- **Grillages de sécurité** hauts et continus devant les tribunes ; panneaux de bord de piste en bandes longues et basses.
- Très peu d'arbres près de la piste : quelques rideaux d'arbres au loin (t 66–70, Hangar Straight).
- Panneaux de distance avant freinage (« 50 », « 150 ») sur fond blanc (t 30, t 78, t 90).

## Mesures (OSM, faits)

- Silverstone Wing : environ 375 m de long, environ 26 m de large en moyenne, `building:levels=3`, `height=30`.
- Tribunes nommées (longueur × largeur moyenne) : Becketts 207 × 18 m ; Luffield 171 × 16 m ; Woodcote A 128 × 19 m ;
  Vale 150 × 17 m ; Club B 170 × 19 m.
- 361 ha de bois ou forêt dans la boîte : en périphérie, pas au bord de la piste (estimation d'après l'onboard).

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `plain` (« terrain dégagé »), mais hors `live` : le circuit garde le décor d'avant (herbe et pins autour de la
ligne centrale). Aucun repère, palette par défaut.

## Écarts probables, par impact (à confirmer par capture)

1. **Les pins** : Silverstone n'a pas d'arbres au bord de la piste ; le vrai décor est de l'herbe rase jusqu'à l'horizon.
2. **Le Wing** : bâtiment de 375 m à toit ondulé, seul repère identifiable du circuit ; absent.
3. **Tribunes basses et longues** couvertes de grillage, loin de la piste : absentes.
4. **Dégagements d'asphalte peints** (vert, bleu, mauve) très larges : à vérifier dans le rendu actuel de la piste.
5. **Ciel couvert gris-blanc** : la lumière d'un été anglais, plus diffuse que celle du jeu (estimation, non vérifiée).
