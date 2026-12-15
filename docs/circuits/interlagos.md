# Interlagos : décor

Fichiers : `lib/circuits/interlagos.js` (données, sources en commentaire), `components/circuits/interlagos.js` (dessin),
`tests/circuits/interlagos.test.js`. Essai : `/garage?decor=interlagos`, variantes B : `&interlagos=B`. Hors `live`.

## Sources

- OpenStreetMap (ODbL), extrait API 0.6 du 2026-12-15, **mesure seulement** : voies `raceway` + `sport=motor` recalées sur
  la ligne centrale du jeu (2,7 m d'écart moyen) ; stands (way 33779114), tribunes (138420844, 138420848, 138550780),
  paddock (138433083), kartódromo (1314540189), lac (138417940), réservoirs (138542322 à 138542326), Vila Autódromo
  (253716585, `residential=slum`), bois (712501507, 1263139977), pelouses (1263139975, 1263139998). Centres et
  rectangles arrondis seulement. Attribution OSM à trancher par Dylan avant `live`.
- Wikidata (CC0) : Q171387 (4 309 m, ouvert en 1940), Q10313928 (kartódromo).
- Onboard pole 2025 (Norris), regardé seulement : cuvette, deux tours jumelles au loin, maisons de briques et tuiles,
  vibreurs et dégagements vert-jaune-bleu, terre rouge, ciel gris, tribunes couvertes.

## Décisions (2026-12-15)

- Cadre gardé `urban` (pas le droit de trancher) ; les `near` découlent de deux constantes (`WALL`, `MIN`) pour qu'un
  changement de cadre ne demande qu'une ligne. Capture de comparaison avec `plain` sur la page de choix.
- Repères posés du premier coup (testé) ; reculs par rapport au réel : tribunes de la ligne droite 3 à 6 m, stands
  2 à 11 m (derrière le bâtiment générique).
- Lac : pas d'eau (changement partagé) ; sa rive est réservée par une pelouse (`margem-lago`) pour que la ville n'y
  pousse pas.
- Tours jumelles de l'horizon : pas posées (position [À FOURNIR], hors de la distance de dessin) ; Overpass indisponible.
- Palette de la ville générique : teintes paulistes (enduits, briques, tuiles), maisons de 2 à 4 niveaux, 8 au plus :
  jugement, point 5 de la page de choix.

## Reste

- Hauteurs réelles : stands, paddock, réservoirs, tribunes [À FOURNIR] (photos Commons à trier).
- Tribunes des virages (Arquibancadas, S do Senna, Lago) : pas de bâtiment dans OSM.
- Passerelle piétonne au-dessus de la piste (OSM way 189535484, s 279) : changement partagé.
