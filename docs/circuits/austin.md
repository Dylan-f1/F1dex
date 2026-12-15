# Austin : décor

Fichiers : `lib/circuits/austin.js` (données, sources en commentaire), `components/circuits/austin.js` (dessin),
`tests/circuits/austin.test.js`. Essai : `/garage?decor=austin`, variantes B : `&austin=B`. Hors `live`.

## Sources

- OpenStreetMap (ODbL), extrait API 0.6 du 2026-12-15 (trois tuiles), **mesure seulement** : voies `raceway` du Grand
  Prix recalées sur la ligne centrale du jeu (2,8 m d'écart moyen, 11,7 m au pire). Tour (node 7911006730, way
  847781224, `height=76.5`), socle (998801550), scène (847781223), gradins de l'amphithéâtre (460658893, 460658895),
  tribune principale (460658889, 460658888, 376713393), stands (376713391), tribunes des virages 1, 12 et 15
  (460658890, 460683347, 460658892), bâtiments du virage 20 et de l'entrée des stands (1573726226, 376713392),
  parkings (376713390, 614097327, 614097983), bois (997474700, 1272901955). Centres et rectangles arrondis
  seulement. Attribution OSM à trancher par Dylan avant `live`.
- Wikipédia en « Circuit of the Americas » : tour de 77 m, plate-forme à 70 m, 18 tubes rouges ; tribune principale de
  9 000 places sur trois niveaux, 20 m, toile tendue ; montée de plus de 11 % au virage 1 ; 41 m de dénivelé sur le
  site ; 5 514 m.
- Commons (lues, non copiées) : « Tower at Circuit of the Americas.jpg », « COTA Tower 217.jpg », « Crowds at Circuit
  of the Americas.jpg » (CC BY-SA). Vignettes gardées en local dans `design/2026-12-15/vague3/austin/commons/`
  (ignoré par git), à effacer après le choix.
- Onboard pole 2025 (Verstappen), regardé seulement.

## Décisions (2026-12-15)

- Tour, auvent et scène dans une seule emprise, la plus serrée du circuit, posée en premier. Fût et voile tournés vers
  la scène d'après les centres OSM ; scène dans l'axe de l'emprise. Testé : les trois pièces tiennent dans l'emprise.
- Gradins de l'amphithéâtre décalés de 24 m le long de la piste (ils touchaient l'emprise de la tour).
- Reculs dus au dégagement hors ville (25,4 m de l'axe) : tribune principale 8,4 m (la ligne droite est un peu
  courbe), stands 4,4 m (derrière le bâtiment générique), tribune du virage 12 moins de 1 m.
- Bâtiment de l'entrée des stands réduit à 76 × 50 m (il touchait la piste du virage 19).
- Hauteurs sans source (stands 16 m, auvent 15 m, scène 11 m, pavillons 9 à 10 m) : jugement, [À FOURNIR].
- Cinq choix en variantes A/B (constantes exportées du dessin), page `design/2026-12-15/vague3/austin/choix.html`.

## Reste

- Étang au sud, bassin de la Grand Plaza, dégagements peints, herbe sèche, relief au-delà de 140 m : changements
  partagés.
- Recalage OSM : la partie à l'est (virage 11) n'est couverte que par la troisième tuile ; aucun repère n'y est posé.
- Photos des stands, du pavillon du virage 20 et de la scène pour les hauteurs [À FOURNIR].
