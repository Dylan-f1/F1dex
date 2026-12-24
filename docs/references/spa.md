# Spa-Francorchamps : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 2). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/spa-2025/`
(une image toutes les 4 s, t 2 à 102) et `design/2026-12-14/references/outils/ob-spa.png`.

## Sources

- Onboard pole 2025 (Norris, 1:40.562), chaîne officielle F1 : https://www.youtube.com/watch?v=dO7UdNWjtsw
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2,2 s.
- Wikimedia Commons, catégorie « Circuit de Spa-Francorchamps » : 115 fichiers directs (CC BY-SA 4.0 surtout, 7 en
  CC0, dont des photos du Tour de France 2017 sur le circuit). Sous-catégories : « Raidillon de l'Eau Rouge »,
  « Bus Stop Chicane », « Photographs of circuit de Spa-Francorchamps from Mapillary », « … circuit maps ».
- OpenStreetMap (API 0.6, boîte 5.955,50.425,5.985,50.448), lu le 2026-12-15, pour mesurer seulement.
- Fichier du jeu : `lib/circuits/spa.js` (cadre `forest`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Forêt de conifères sombres** (sapins, épicéas : essence estimée à l'œil) sur des **collines** qui ferment
  l'horizon de tous côtés (t 22–34, t 46, t 82–90).
- **Vues de vallée** : la piste domine des pentes herbeuses et des bois en contrebas (t 10, t 58, t 78).
- **Virage montant** après la ligne droite des stands, tribune au sommet (t 18) : le Raidillon d'après sa place dans le tour (à confirmer sur une capture plus serrée).
- Vibreurs **rouge et jaune**, larges, et dégagements d'asphalte peints **vert** (t 34–38, t 54–58, t 70–78, t 90–98).
- **Bacs à gravier** clairs à l'extérieur de certains virages (t 74).
- Grandes **tribunes couvertes** au départ et à La Source (t 2, t 14, t 102) ; long bâtiment des stands à droite au
  départ.
- Ciel gris-blanc lumineux, lumière diffuse (tout le tour).

## Mesures (OSM, faits)

- Bâtiment des stands F1 : environ 311 m de long, 23 m de large en moyenne.
- Tribunes nommées : RX 212 × 24 m ; Raidillon 130 × 20 m ; Endurance 105 × 29 m ; F1 92 × 21 m.
- 256 ha de bois ou forêt dans la boîte de 2,1 × 2,6 km environ : près de la moitié de la surface (estimation à partir
  du balisage OSM).
- Le relief du jeu va de 0 à 102 m sur le tour (`lib/relief-data.js`, OpenF1) : la piste monte et descend déjà.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `forest`, mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Les collines autour** : la piste a son relief, mais le terrain voisin et l'horizon doivent monter avec elle
   (vallées, crêtes boisées) ; d'après `lib/terrain.js`, le sol suit la piste de près puis rejoint un niveau plat au-delà de 140 m.
2. **Densité et teinte de la forêt** : masses continues de conifères vert très sombre, pas des pins isolés.
3. **Raidillon** (à confirmer sur l'onboard, voir t 18) et sa tribune au sommet : le repère le plus connu du circuit ; absent.
4. **Vibreurs rouge et jaune** et dégagements peints vert.
5. **Tribunes et stands** du départ et de La Source (stands 311 m) : absents.
