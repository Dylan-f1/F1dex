# Austin (Circuit of the Americas) : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 3). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/austin-2025/`
(une image toutes les 4 s, t 2 à 98) et `design/2026-12-14/references/outils/ob-austin.png`.

## Sources

- Onboard pole 2025 (Verstappen, 1:32.510), chaîne officielle F1 : https://www.youtube.com/watch?v=lqDFtwA7EKQ
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2,3 s environ.
- Wikimedia Commons (relu le 2026-12-15) : catégorie « Circuit of the Americas » : 45 fichiers directs (CC BY-SA 2.0 surtout, 2 CC0, 3 domaine public). Sous-catégories utiles : « Observation Tower (Circuit of the Americas) », « Painted curbs of Circuit of the Americas », « Amphitheatre », « … circuit maps ». Pas encore triée photo par photo.
- Fichier du jeu : `lib/circuits/austin.js` (cadre `plain`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Montée très raide** vers le premier virage, en épingle à gauche au sommet (t 6–14).
- **Dégagements d'asphalte immenses peints rouge-orangé**, bandes blanches et bleues, et **vert** dans les S
  (t 10–38, t 58–62, t 78, t 94).
- Prairie **plate et sèche**, herbe jaune, très peu d'arbres (t 18–26, t 46–58).
- **Tour d'observation** rouge en ombrelle (structure de haubans) visible au loin dans le dernier secteur (t 86–90).
- **Tribunes permanentes** blanches et hautes au départ et dans le dernier secteur (t 2, t 66–70, t 94–98).
- Soleil bas en face dans le dernier secteur, image éblouie (t 74–90, t 98).

## Mesures

- Relief du jeu : 0 à 29,7 m (`lib/relief-data.js`, OpenF1) : la montée du premier virage est dans les données.
- Pas d'extraction OSM faite (tour, tribunes) : à faire.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `plain`, mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Dégagements peints rouge-orangé** très larges : la couleur qui identifie le circuit.
2. **La tour d'observation** visible depuis le dernier secteur : repère unique ; absente.
3. **Prairie sèche jaune** sans pins.
4. **Tribunes blanches permanentes** au départ.
5. **Soleil bas** dans le dernier secteur (estimation : dépend de l'heure).
