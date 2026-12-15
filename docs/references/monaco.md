# Monaco : références réelles et écarts avec le jeu

Recherche du 2026-12-14 (agent références). Ce document décrit la réalité et les écarts ; **il ne tranche aucune
direction artistique** : Dylan décide de ce qu'on corrige, dans quel ordre et dans quel style. Les publicités du jeu restent
« SPEEDTRACK PADDOCK » ou `[À FOURNIR]` : les marques vues sur les vidéos et photos ne sont citées que pour décrire la
couleur et la place des bâches, jamais à recopier.

Planche côte à côte (référence / jeu, par virage) : `design/2026-12-14/references/monaco.html` (dossier ignoré par git,
images de référence pour l'œil seulement, à ne jamais copier dans le jeu ni dans le dépôt).

## Sources

| Source | Licence | Ce qu'on en tire |
|---|---|---|
| Onboard de la pole 2025 (Norris), chaîne officielle F1 : https://www.youtube.com/watch?v=_5Lr6fDIZG8 | vidéo YouTube, droits F1 : **regardée seulement**, captures pour l'œil dans `design/` | ce qu'on voit depuis la voiture, virage par virage (timecodes plus bas) ; tour de 1:09.954, chrono de l'incrustation = temps vidéo − 2 s |
| Wikimedia Commons, photos de crash71100 datées du 2022-05-23 (semaine d'installation du Grand Prix 2022 : route encore ouverte, barrières en place), catégories « Sections of the Circuit de Monaco » | **CC0** | bâtiments, glissières, grillages, trottoirs, végétation, relief, par virage (liens fichier par fichier dans la planche et `design/2026-12-14/references/img/commons/*/sources.txt`) |
| OpenStreetMap, extrait du 2026-12-14 (API 0.6, boîte 7.412–7.434 E, 43.729–43.747 N) | **ODbL** : mesure de référence seulement. Dylan refuse la mention « © contributeurs OpenStreetMap » (2026-12-01) : **ne rien copier dans le jeu sans trancher la mention** | étages (`building:levels`), hauteurs, emprise de la piscine, longueur du tunnel routier |
| Sources déjà notées dans `docs/DECISIONS.md` (2026-12-01, 2026-12-09) : Wikidata (CC0), Wikipédia en (CC BY-SA, faits), Commons (Casino, Café de Paris, Fairmont, tunnel), plan FIA 2024 des stands | voir DECISIONS | côtés et étages des repères, ordre des stands |

Scripts d'analyse (hors dépôt) : `design/2026-12-14/references/outils/` (`osm_anchors.py`, `commons_cat.sh`, `sheet.py`).

## Comment comparer (et ses limites)

- **Caméra** : l'onboard est filmé du haut de l'arceau (environ 1 m au-dessus de la piste, très près du sol) ; les captures
  du jeu sont en caméra de poursuite, derrière et au-dessus de la voiture. Les cadrages ne sont donc **pas identiques** :
  les hauteurs apparentes des glissières et des immeubles se comparent mal. **Je n'ai pas relancé le jeu** : un autre agent
  refactorait le dossier au même moment (fichiers modifiés, `lib/circuits/` créé pendant la recherche), j'ai utilisé les
  captures existantes de `Projet-Front/design/` (2026-11-30 au 2026-12-13), copiées et renommées par date dans
  `design/2026-12-14/references/img/monaco-jeu/`. **Elles précèdent la voie des stands du 2026-12-14** et le refactor.
- **Repères de s** (abscisse du jeu, tour de 3 258 m ; FIA 3 337 m) : ceux d'ETAT et de la SPEC, pas recalculés : T1 194,
  Beau Rivage 370–650 (DECISIONS 2026-12-06), Casino ≈ 880, épingle ≈ 1213, Portier ≈ 1380, tunnel du jeu 1440–1660,
  chicane du port 1712, Tabac 2319, chicanes de la Piscine 2471/2501 et 2635/2656, Rascasse 2729 et 2846,
  Anthony Noghès 2931, ligne 0. Massenet et Mirabeau n'ont pas de s mesuré : **estimations** ≈ 800 et ≈ 1100.
- **Lumière** : l'onboard est en plein soleil de fin d'après-midi (ombres longues, contre-jour), les photos Commons par
  temps couvert ou ensoleillé selon le jour. Les couleurs se lisent donc à ± une teinte.

## Ce qui vaut pour tout le tour (vu sur l'onboard et toutes les photos)

1. **Glissières** : acier galvanisé gris à deux ou trois lisses superposées (photos Commons, tous les virages), posées sur
   le bord du trottoir. En course, elles sont **presque entièrement gainées de bâches publicitaires** pleine hauteur
   (bleu, noir, vert, blanc, jaune, violet selon la section ; onboard t 8 à 78). Les rares tronçons nus montrent l'acier
   strié (onboard t 24 et t 52). **Jeu** : glissière continue rouge et blanc, 1,15 m (`STREET_BELT_HEIGHT`), choix de
   signature de Dylan (2026-12-01) malgré les photos : **écart signalé, pas une correction à faire sans lui**.
2. **Grillage anti-débris** : au-dessus des glissières, grillage à mailles losange sur poteaux inclinés vers la piste,
   avec câbles, sur la plus grande partie du tour, des deux côtés (Commons Beau Rivage, Massenet, Mirabeau, Piscine,
   Rascasse ; onboard t 8–12). Hauteur **estimée** à 3–4 m au-dessus de la chaussée (comparée aux portes et aux étages sur
   les photos, non mesurée). **Jeu** : aucun grillage en ville (le grillage du jeu n'existe que sur les circuits ouverts).
3. **Protections jaunes et orange** (blocs mousse type « TecPro », bâches jaunes du manufacturier de pneus) aux
   dégagements : Sainte-Dévote, épingle, Mirabeau, Portier, chicane du port, Rascasse, Noghès (onboard t 28, 30, 60–64 ;
   Commons Portier 2). **Jeu** : absentes.
4. **Tribunes temporaires**, hautes et pleines : vue vers la place du Casino depuis Massenet (t 16), port et chicane
   (t 44–46), Piscine des deux côtés (t 54–58), Rascasse (t 60), ligne droite (t 70–74). **Jeu** : quelques tribunes
   génériques.
5. **Portiques et passerelles** au-dessus de la piste, habillés de bâches : Sainte-Dévote (portique jaune, Commons),
   entre Mirabeau et Portier (t 32), Rascasse (passerelle bleue et verte, Commons Rascasse 2), sortie de Noghès (t 64),
   feux de départ (t 70). **Jeu** : aucun à Monaco (la passerelle publicitaire du 2026-12-14 n'y a pas trouvé de place).
6. **Fond de décor en relief** : le Rocher de Monaco-Ville (falaise couverte de végétation, palais et vieille ville au
   sommet) domine la Piscine, la Rascasse et Noghès (Commons Piscine 2-3, Rascasse 1, Noghès 1) ; derrière la ville, des
   montagnes calcaires (Tête de Chien, Mont Agel ; noms et altitudes à vérifier) ferment l'horizon nord depuis Beau
   Rivage, la Rascasse et la ligne droite (Commons Beau Rivage 2, Rascasse 2, Noghès 3). **Jeu** : ville en gradins plate
   au loin, montagnes génériques du ciel, pas de Rocher.
7. **Immeubles** : mélange de tours résidentielles des années 1960–80 (12 à 26 étages, balcons filants, beige, saumon,
   rose, stores bleus ou orange) et de façades Belle Époque (Casino, Hôtel de Paris, Beau Rivage, Métropole). Mesures OSM
   plus bas. **Jeu** : immeubles de 4 à 9 étages au premier rang, 2 de plus par rang en retrait, 14 au plus (`CITY` dans `lib/city-layout.js`), ville en gradins au loin de 4 à 12 (`lib/monaco-surroundings.js`) ; fenêtres régulières et rez-de-chaussée à
   arcades, répétés tout le tour.
8. **Végétation** : pins parasols (Sainte-Dévote, Beau Rivage, ligne droite, Noghès), grands arbres à large couronne à
   Mirabeau, palmiers au Casino, cyprès à Noghès, falaise verte du Rocher, haies sur les murs de Portier. **Jeu** : zéro
   arbre en ville, sauf les palmiers du Casino.
9. **Sol** : asphalte gris moyen avec les marquages de la route ouverte (axes pointillés, passages piétons zébrés,
   flèches ; t 24, t 62, Commons Massenet), bandes vertes peintes au Casino, ligne jaune de sortie des stands à
   Sainte-Dévote ; trottoirs en carreaux rouges ou dallage (Commons Sainte-Dévote 3, Beau Rivage 1, Portier 3). Vibreurs
   rouge et blanc bas et plats. **Jeu** : asphalte uniforme, lignes de bord blanches, vibreurs rouge et blanc.

## Virage par virage

Format : **Réf.** (ce que montrent les sources) / **Jeu** (capture et date) / **Écarts** (du plus au moins visible) /
**Mesurable** / **Estimations** (marquées comme telles). Timecodes : secondes de la vidéo Norris
(`https://www.youtube.com/watch?v=_5Lr6fDIZG8&t=<secondes>s`).

### 1. Sainte-Dévote (T1, s ≈ 194)

- **Réf.** Onboard t 5–7 : freinage en descente légère, virage à droite, glissières gainées de noir et de couleurs, grue
  TV. Commons Sainte-Dévote 1-3 (CC0) : portique jaune au-dessus de la sortie, blocs rouge et blanc en plastique au
  dégagement, grands pins parasols, tours rondes de 15 étages et plus au fond, trottoir en carreaux rouge et gris, la
  chapelle n'est pas visible depuis la piste.
- **Jeu** : pas de capture dans le virage ; `2026-12-13-s240-panneau` montre la sortie (s 240, 46 m après T1) : glissières rouge et blanc, immeubles génériques, panneau publicitaire.
- **Écarts** : 1) pas de portique ni de dégagement protégé ; 2) pas de pins parasols ; 3) tours trop basses (OSM ci-dessous).
- **Mesurable** (OSM, bâtiments à moins de 90 m du point de courbure maximale de la raceway OSM, 43.73695 N 7.42156 E) :
  13 bâtiments, 8 avec étages : 3 à 18, médiane 6 (Ermanno Palace 18, Le Panorama 16, Les Princes 6, Les Bruyères 6).
- **Estimations** : largeur du dégagement 15–20 m d'après la photo, non mesurée.

### 2. Montée de Beau Rivage (s ≈ 370–650)

- **Réf.** Onboard t 8–12 : ligne droite en montée, haut mur à gauche surmonté du grillage, bâches bleues et violettes
  pleine longueur des deux côtés, réverbères, immeubles à droite. Commons Beau Rivage 1-3 : glissière à 3 lisses, grillage
  haut à poteaux et câbles, trottoir en carreaux rouges, en haut une façade Belle Époque crème à baies cintrées
  (immeuble « Beau Rivage » ou voisin, nom non confirmé), tours de 15–20 étages saumon et beige au fond, pin parasol.
- **Jeu** : pas de capture dédiée ; DECISIONS 2026-12-06 décrit le relief (19 à 38 m) et les murs de soutènement.
- **Écarts** : 1) grillage et bâches absents ; 2) les tours du fond manquent (silhouette plate) ; 3) pas de façade
  Belle Époque en haut de la montée.
- **Mesurable** (OSM, 90 m autour de l'immeuble « Le Beau Rivage ») : 11 bâtiments, 8 avec étages : 2 à 8, médiane 5 ;
  Le Beau Rivage 8 étages, couleur OSM « yellow » ; 21 arbres cartographiés.
- **Estimations** : pente perçue forte sur l'onboard, cohérente avec le relief OpenF1 déjà dans le jeu.

### 3. Massenet (T3, s ≈ 800, estimation)

- **Réf.** Onboard t 14 (approche) et t 16 : virage à gauche long, bâche rouge pleine hauteur sur la glissière gauche, au fond une tribune
  pleine (place du Casino), collines vertes et immeubles de Monte-Carlo. Commons Massenet 1-3 : Hôtel de Paris (façade
  crème sculptée, marquise de verre et fer), immeuble courbe à balcons (côté jardins), pavillons bas à stores, glissières
  à bâche rouge, Casino au fond avec ses tours à dômes verts.
- **Jeu** : capture `2026-12-01-casino-route` (Casino de face) ; l'Hôtel de Paris est un repère (DECISIONS 2026-12-01).
- **Écarts** : 1) bâche rouge continue et grillage absents ; 2) tribune de la place absente ; 3) immeuble courbe et
  pavillons bas absents.
- **Mesurable** (OSM, 90 m autour de la statue Massenet) : 3 bâtiments, 2 et 3 étages renseignés seulement (peu de
  données ; l'Hôtel de Paris a 9 étages d'après Wikidata, DECISIONS 2026-12-01).

### 4. Casino (T4, s ≈ 880)

- **Réf.** Onboard t 18–20 : place du Casino à droite, petit pavillon à dôme, palmiers, grands arbres, bâches bleu clair
  et vertes, grue ; descente vers Mirabeau bordée d'immeubles à gauche et d'arbres à droite. Commons (Casino, CC BY-SA
  2.0, Lamb 2016, déjà cité) : tribunes sur la place pendant la course.
- **Jeu** : `2026-12-01-casino-route`, `-cafe-route`, `-s870`, `-s900`, `-s905` : Casino crème à tours, Hôtel de Paris,
  jardin rond et palmiers, voitures garées, glissières rouge et blanc.
- **Écarts** : 1) le Casino du jeu est proche et frontal ; sur l'onboard la place se lit surtout par les arbres et le
  pavillon, le Casino est en retrait (à confirmer avec une seconde vidéo) ; 2) voitures garées : pendant la course la place
  est occupée par des tribunes et des structures (jugement de Claude déjà noté le 2026-11-30, confirmé par l'onboard : aucune
  voiture visible) ; 3) arbres de la descente absents.
- **Mesurable** : 33 arbres cartographiés par OSM à moins de 90 m de la place.

### 5. Mirabeau Haute (T5, s ≈ 1100, estimation)

- **Réf.** Onboard t 24–26 : descente à l'ombre, glissière nue à 3 lisses à gauche, au fond un immeuble blanc à terrasses
  pleines de spectateurs, bâches noires à logo. Commons Mirabeau 1-3 : très grands arbres à couronne large (ficus ou
  platanes, espèce non vérifiée), bâches vertes et bleues, immeuble Belle Époque crème à bow-windows, passages piétons.
- **Jeu** : pas de capture.
- **Écarts** : 1) arbres absents (c'est la marque visuelle de Mirabeau sur les photos) ; 2) tour « Le Mirabeau » absente
  (26 étages, 81 m d'après OSM) ; 3) protections jaunes au dégagement absentes.
- **Mesurable** (OSM, 90 m autour de l'immeuble « Le Mirabeau ») : Le Mirabeau **26 étages, hauteur 81 m** ; Sardanapale
  8 ; Riviera Palace 2 (renseignement probablement incomplet).

### 6. Épingle du Fairmont (T6, s ≈ 1213)

- **Réf.** Onboard t 28–30 : virage très serré à gauche en descente, protections orange et jaunes en face, vibreurs rouge
  et blanc, bâches noires, immeubles en gradins et végétation au-dessus. Photos déjà lues (DECISIONS 2026-12-01) : Fairmont
  à l'extérieur, île plantée de palmiers à l'intérieur.
- **Jeu** : `2026-12-01-epingle` (vue de dessus), `2026-12-01-s1218` : Fairmont à balcons, épingle bordée de rouge et blanc.
- **Écarts** : 1) protections orange et jaunes absentes au point de corde extérieur ; 2) île plantée de palmiers à
  vérifier dans le jeu (non visible sur les captures) ; 3) grillage absent.
- **Mesurable** : 19 arbres OSM à moins de 90 m du mémorial « Fairmont Hairpin ».

### 7. Mirabeau Bas et Portier (T7–T8, s ≈ 1290–1380)

- **Réf.** Onboard t 32–34 : passage sous une structure qui porte une bannière, bâches bleues, protections jaunes,
  puis Portier à droite avec la mer qui s'ouvre. Commons Portier 1-3 : tours de 10 à 15 étages saumon à balcons bleus,
  mur de soutènement en pierre claire surmonté de haies et de palmiers, protections orange, trottoir en carreaux rouges.
- **Jeu** : pas de capture.
- **Écarts** : 1) la mer ne s'ouvre pas à droite en sortie de Portier (à vérifier en jeu) ; 2) tours et mur planté
  absents ; 3) protections orange.
- **Mesurable** : 5 bâtiments OSM à moins de 90 m, un seul avec étages (Sardanapale 8).

### 8. Tunnel (jeu s 1440–1660)

- **Réf.** Onboard t 36,3 (entrée) à 41,8 (sortie, éblouissement total à t 42), relevé à la demi-seconde : courbe à droite, deux files de
  luminaires au plafond, lumière très chaude (orangée) à l'image, paroi droite claire, bandes lumineuses côté gauche.
  Commons Tunnel 1-3 (CC0) : plafond plat en béton, luminaires sur le bord, parois de carreaux blancs côté terre avec
  entrées de parking, glissières à bâche, côté mer ouvert entre des piliers sur une partie de la longueur, lumière blanche
  à jaune (la teinte orange de l'onboard tient peut-être au réglage de la caméra : **incertain**).
- **Jeu** : `2026-12-01-tunnel-int`, `-tunnel-mi`, `-s1500`, `-s1560` : galerie à plafond plat, piliers côté mer,
  luminaires, glissières rouge et blanc.
- **Écarts** : 1) **longueur** : le jeu fait 220 m ; OSM donne 355 m pour le tronçon principal du boulevard Louis-II en
  tunnel (+ 17 m de petits tronçons) ; l'onboard passe environ 5,5 s dedans, ce qui donne 370 à 430 m à 240–280 km/h
  (vitesse estimée, pas lue : la vidéo n'affiche pas la vitesse) ; 2) teinte de la lumière (à trancher : photo blanche ou onboard orangé) ; 3) entrées de
  parking et carreaux blancs côté terre absents.
- **Mesurable** : longueur OSM 355 m (way 4230891, layer −1) ; durée onboard 5,5 ± 0,5 s.

### 9. Chicane du port (s ≈ 1712)

- **Réf.** Onboard t 44–46 : sortie du tunnel en descente, port à gauche plein de yachts, collines de Monaco en gradins
  au fond, panneau de distance « 50 », bâches rouges puis violettes, grande tribune couverte d'un toit en auvent à droite
  du port, vibreurs rouge et blanc.
- **Jeu** : pas de capture dédiée ; le port est construit (DECISIONS 2026-11-29).
- **Écarts** : 1) tribune couverte au bord du port ; 2) panneaux de distance avant la chicane ; 3) collines en gradins au
  fond (voir « fond de décor »).

### 10. Tabac (T12, s ≈ 2319)

- **Réf.** Onboard t 48–52 : quai le long du port à gauche (yachts, mâts), immeuble moderne vitré à terrasses à droite,
  bâches violettes, puis glissière nue à 3 lisses et tribune pleine en face.
- **Jeu** : `2026-12-01-s2240` : port à gauche avec yacht, immeubles génériques, glissières rouge et blanc.
- **Écarts** : 1) tribune en face du virage ; 2) immeuble vitré moderne (Yacht Club ?, **à confirmer**) remplacé par des
  façades génériques ; 3) bâches.
- **Mesurable** : 8 bâtiments OSM à moins de 90 m du point de courbure, un seul avec étages (3).

### 11. Piscine (T13–T16, s ≈ 2471–2656)

- **Réf.** Onboard t 54–58 : on ne voit **pas** l'eau ; tribunes pleines des deux côtés, yachts à gauche, bâches bleu
  foncé et blanches, tours d'éclairage et grues. Commons Piscine 1-3 : à droite, le bâtiment des stands et des loges à deux
  niveaux (bandeau sombre, vitrages), glissières, grillage, au fond le Rocher vert et la vieille ville.
- **Jeu** : `2026-12-01-s2650`, `2026-12-12-piscine-route` : chicane bordée de rouge et blanc, tribune bleue, immeubles
  génériques ; piscine Sculta 38 × 25 m posée à s 2580.
- **Écarts** : 1) le **Rocher** manque au fond ; 2) tribunes des deux côtés (une seule dans le jeu) ; 3) bâtiment
  des stands à deux niveaux visible derrière les glissières (construit le 2026-12-14, pas vu sur capture).
- **Mesurable** (OSM) : centre sportif « Stade Nautique Rainier III » d'emprise environ 49 × 95 m (boîte nord-est), bassin
  d'emprise 28 × 52 m dans cette boîte (bassin incliné : cohérent avec 50 × 25 m, DECISIONS 2026-12-09) ; hauteur 10 m
  pour un bâtiment voisin.

### 12. Rascasse (T17–T18, s ≈ 2729–2846)

- **Réf.** Onboard t 60–62 : protections jaunes pleine hauteur, immeuble saumon et terre cuite à arcades et terrasses
  derrière (restaurant de la Rascasse), boutique à enseigne, tribune pleine à gauche. Commons Rascasse 1-3 : passerelle
  bleue et verte au-dessus de la piste, immeubles saumon de 4 à 6 étages, Rocher et montagne calcaire au fond.
- **Jeu** : pas de capture.
- **Écarts** : 1) protections jaunes et passerelle ; 2) Rocher et montagne ; 3) façade saumon à arcades.
- **Mesurable** : 2 bâtiments OSM à moins de 90 m du bar « La Rascasse », sans étages renseignés.

### 13. Anthony Noghès (T19, s ≈ 2931)

- **Réf.** Onboard t 64–68 : virage à droite, bâches noires, mur jaune haut à gauche, structure au-dessus de la sortie.
  Commons Noghès 1-3 : cyprès, pins parasols, immeubles saumon et beige de 6 à 8 étages, Rocher avec le fort à gauche,
  montagnes au fond, entrée des stands balisée.
- **Jeu** : pas de capture.
- **Écarts** : 1) cyprès et pins ; 2) Rocher ; 3) mur jaune.

### 14. Ligne droite et stands (s 2931 → 194)

- **Réf.** Onboard t 68–78 : bâches noires à droite, à l'ombre, feux de départ sur portique (t 70), grandes tribunes, au
  fond la ville de Monte-Carlo en gradins (immeubles roses et beiges) et la colline. Commons Départ 1 : pin parasol isolé
  dans un îlot, immeubles de 8–10 étages à stores bleus, grillage. Stands : plan FIA 2024 (DECISIONS 2026-12-09).
- **Jeu** : `2026-11-30-depart` (feux, garages génériques, avant les stands de Monaco) ; `2026-12-13-s240-panneau` et
  `-dalle` (sortie vers Sainte-Dévote).
- **Écarts** : 1) tribunes hautes ; 2) ville en gradins visible au fond (le relief est plat au loin dans le jeu) ;
  3) pin parasol de l'îlot de départ.

## Les dix écarts qui pèsent le plus sur le réalisme

Classés par part de l'écran et de la durée du tour où ils se voient (jugement de Claude) :

1. **Glissières sans grillage anti-débris** : le grillage est au-dessus de la glissière presque partout en vrai ; absent
   en ville dans le jeu.
2. **Glissières rouge et blanc au lieu d'acier gainé de bâches continues** : choix de signature de Dylan (2026-12-01),
   rappelé ici parce que c'est l'élément le plus visible du tour.
3. **Fond de décor plat** : ni le Rocher de Monaco-Ville (Piscine, Rascasse, Noghès), ni les montagnes calcaires
   derrière la ville, ni la ville en gradins qui monte.
4. **Immeubles trop bas et trop semblables** : 4 à 9 étages au bord de la piste dans le jeu (14 au plus en retrait) ; en vrai des tours de 15 à 26 étages près de
   la piste (OSM : Ermanno Palace 18, Le Panorama 16, Le Mirabeau 26 / 81 m) mêlées aux façades Belle Époque.
5. **Tunnel trop court** : 220 m dans le jeu, environ 355 m (OSM) à 430 m (durée onboard, vitesse estimée).
6. **Tribunes temporaires** : hautes et pleines à Massenet/Casino, au port, aux deux côtés de la Piscine, à la Rascasse,
   sur la ligne droite.
7. **Végétation absente** : pins parasols, grands arbres de Mirabeau, cyprès, haies et falaise verte.
8. **Protections jaunes et orange** aux dégagements (Sainte-Dévote, épingle, Mirabeau, Portier, chicane, Rascasse).
9. **Portiques et passerelles** au-dessus de la piste (Sainte-Dévote, Mirabeau–Portier, Rascasse, départ).
10. **Sol trop propre** : marquages de route ouverte (passages piétons, pointillés, flèches), bandes vertes du Casino,
    trottoirs en carreaux rouges.

Déjà connus et confirmés ici : voitures garées devant le Casino (aucune pendant la course sur l'onboard), longueur du
tunnel `[À FOURNIR]` (désormais mesurée sur OSM, à valider), Hôtel de Paris (fait le 2026-12-01).

## Ce qui reste à faire

- Relancer le jeu une fois le refactor fini et refaire **les mêmes cadrages** que l'onboard (caméra au niveau de
  l'arceau si le jeu le permet), surtout Sainte-Dévote, Beau Rivage, Mirabeau, Portier, chicane du port, Rascasse,
  Noghès, sans capture aujourd'hui (7 virages sur 14 en ont une).
- Une seconde vidéo (autre année, autre heure) pour confirmer la place du Casino et la teinte du tunnel.
- Hauteur réelle du grillage et des glissières (une photo avec une personne à côté suffirait).
- Noms et altitudes des montagnes de fond (Wikidata) avant de les modéliser.
