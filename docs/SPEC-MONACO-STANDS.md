# Spec : Monaco fidèle (couloir de la Piscine, stands, paddock)

Demande de Dylan, 2026-12-09 : « la piscine comme la vraie », stands et paddock qui ne correspondent pas à la réalité, graphismes retravaillés avec Blender. Sources et mesures : `docs/DECISIONS.md` (2026-12-09), plans FIA dans `design/2026-12-09/references/` (ignoré par git).

## Objectif

À Monaco (clé de circuit `22` seulement) : couloir entre la ligne droite et la route de la Piscine à la largeur réelle, stands et garages dans l'ordre réel, piscine de 50 × 25 m, paddock au quai Antoine-Ier, repères uniques modélisés dans Blender. Les 23 autres circuits ne changent pas.

## Faits tenus pour vrais (FIA 2024, Wikipédia en, gpdestinations)

- Ordre en travers : piste | garages | voie des stands. La voie commence après le virage 18 et finit au virage 1.
- 13 blocs de 3 baies, de l'entrée vers la sortie : réservé, FIA, Red Bull, Mercedes, Ferrari, McLaren, Aston Martin, Alpine, Williams, Racing Bulls, Sauber, Haas, FOM. Deux étages, étage vitré, ingénieurs au-dessus du garage, pas de muret.
- Paddock : quai Antoine-Ier, au sud de la Rascasse, séparé des garages.
- Couloir ligne droite / route de la Piscine : environ 60 m d'axe en axe au niveau du bassin (mesure sur capture satellite, à refaire sur plusieurs points, voir étape 1) ; le jeu a 25 à 51 m.

## Étapes (dans cet ordre)

1. **Mesurer la coupe réelle** à 3 ou 4 endroits le long du bassin (axe de la droite, bords du bloc blanc, voie, bords du bassin, axe de la Piscine), les relier à des `s` du jeu par les deux chicanes (13-14 et 15-16), et vérifier si c'est la ligne droite ou la Piscine qui est décalée en ajustant le plan FIA sur le reste du tour (tunnel, Casino, Mirabeau). La ligne MultiViewer est peut-être une trajectoire et non l'axe de la route (3 258 m contre 3 337 m).
2. **Déformer le tracé une seule fois, pour Monaco**, dans le pipeline (`buildTrack` ou `buildCircuitTrack`), pas dans `tests/fixtures/circuits.json` (l'appli lit MultiViewer en direct). Vérifier tout ce qui dépend de `s` : `TUNNEL`, `s` des repères, port, index de `RELIEF['22']`, `STREET_GAP`. Longueur du tour la moins modifiée possible. Refaire la comparaison avant/après des repères (2026-12-06) : rien hors zone ne bouge. Meilleurs tours de Monaco remis à zéro par la clé existante.
3. **Voie des stands de Monaco** : polyligne propre à Monaco (le modèle générique est un décalage de l'axe et ne peut pas replier l'entrée après le virage 18 ni la sortie au virage 1). Garages à deux étages en 13 blocs. **Change le trajet de l'arrêt aux stands que Dylan a validé** (« tout est bon ») : à lui dire.
4. **Piscine** (2026-12-12 : bassin 38 × 25 m, emprise 46 × 36 m, posée à s 2580 entre les chicanes, SANS déformer le tracé ; faite, voir DECISIONS). La question « 50 × 25 en déformant le tracé » est close par ce choix de Dylan.
5. **Modèles des repères uniques** (2026-12-12, choix de Dylan : Sculta pour les surfaces planes, Blender seulement pour textures ou organique ; la Piscine est faite) :, une fois la géométrie figée : budget par repère dans DECISIONS, page de choix avant intégration (règle de Dylan du 2026-12-09).
6. **Paddock** au quai Antoine-Ier : tranche à part.

## Risques

- Déformer le tracé touche la longueur du tour, le relief, les tests Monaco et les meilleurs tours.
- Déplacer la Piscine pousse dans le port ; déplacer la droite touche la ligne de départ et les tribunes : à décider à l'étape 1.
- Blender : poids des fichiers sur téléphone, rien mesuré sur un vrai téléphone à ce jour.

## Étape 3, conception (2026-12-13, après le choix « A » de Dylan)

**Mesure du couloir** (script de session, relief réel, test de place avec marge de 3 m) : à droite de la ligne droite (côté stands du modèle actuel, tracé horaire), l'espace libre avant un autre tronçon de piste est de **25 à 64 m** de s 2800 à s 222 : 45 m à s 2800 (T17), plus de 120 m de s 2840 à 2920, puis **46, 25, 27, 30** (s 2960 à 3080), **56 à 64** (3120 à 3240), **38, 30, 29, 31** (s 22 à 142), 39 à 182. À gauche : libre (> 120 m). Besoin de la coupe cible : dalle 1,2 + garages 10 + voie 9 = environ 20 m, plus la marge. **Ça tient**, au plus juste vers s 3000 (25 m). La Piscine (s 2580) est hors de ce tronçon.

**Repères de s** (jeu) : T17 2729, T18 2846, T19 2931, ligne de départ 3258 = 0, T1 194. Voie réelle : de juste après T18 jusqu'à T1 (environ 600 m en s, à vérifier sur le plan FIA). Le modèle actuel : entrée à −220, sortie à +185 (405 m), côté droit.

**Point de conception à valider avec Dylan (écart avec ce qu'il a choisi)** : « A » a été présenté comme une voie sur sa propre polyligne, avec changement de repère de la voiture. La mesure montre que sur la ligne droite la voie est parallèle à la piste, donc **représentable par un écart à l'axe** (le modèle actuel), sans changer de repère. Seuls les deux bouts posent un problème : T19 (s 2931) et T1 (s 194) sont des virages serrés côté intérieur, où un écart de 20 m et plus n'a pas de sens. Plan : **garder le repère de la piste** et donner à Monaco des paramètres propres (garages **entre** la piste et la voie, entrée juste après T19, sortie avant T1 avec rampes plus longues), plutôt que la polyligne séparée. C'est plus sûr (les 23 autres circuits et `car-drive` ne changent pas) et visuellement proche de A. Si l'entrée juste après T18 est exigée, il faudra la polyligne.

**Appels à reprendre** (liste par grep) : `lib/pit-lane.js` (forme de la voie : `PIT_LANE`, `laneOuter`, `onPitSurface`, `pitContact`, `nearPitLane`), `lib/pit-stop.js` (zone limitée), `lib/pit-garage.js` (emplacement du box, façade, garages en face), `lib/circuit-scenery.js` (bâtiment des stands, portique), `lib/car-drive.js` (surface, contacts, arrêt), `lib/circuit-features.js` (voie libre de vibreur, gravier, mur), `lib/terrain.js` (`pavedEdge`), `lib/city-layout.js` et `lib/monaco-landmarks.js` (place réservée), `components/drive-pit.js` (revêtement, lignes, muret, panneaux, box), `components/drive-mode.js` ; tests `pit-lane`, `pit-crew`, `pit-pilot` (pilote automatique), `circuit-scenery`, `monaco-decor`, `city-*`. Chaque appel : branche Monaco ou générique. Test à ajouter : la voie des autres circuits est identique avant et après (entrée, sortie, box, côté).

**Construit le 2026-12-14 dans la variante « repère de la piste », à confirmer par Dylan** (voir DECISIONS 2026-12-14) : `MONACO_PIT` dans `lib/pit-lane.js`, entrée rel −300 (après T19, pas après T18 : il faudrait la polyligne), garages de −150 à +60 en 13 blocs, sortie +165, coupe 1,2 + 9 + 8,5 = 18,7 m (20,2 m faisait raccourcir la Piscine). Autres circuits figés par `tests/pit-lane-others.test.js`. Sauvegarde hors dépôt faite avant : `../Projet-Front-sauvegarde-2026-12-13/`.
