# Références réelles des circuits

But : donner aux agents « un par circuit » ce que montre la réalité (vidéos onboard, photos libres, cartes) et ce qui
manque ou est faux dans le jeu. Ces documents **décrivent** ; ils ne tranchent aucune direction artistique : Dylan
choisit quoi corriger et comment.

## Méthode (2026-12-14)

1. **Onboard d'un tour complet** (tour de pole « Pirelli » de la chaîne officielle F1 sur YouTube), ouvert dans le
   navigateur de test (Playwright), cookies refusés, lecture suivante automatique coupée, publicités attendues ou passées.
   La vidéo est mise en pause à chaque instant voulu et **seule l'image de la vidéo** est capturée (toutes les 2 s pour
   Monaco, 4 s pour les vagues 1 à 3, 0,5 s dans le tunnel de Monaco). Rien n'est téléchargé d'autre ; aucun outil installé.
   Chaque capture est nommée par son temps vidéo : `https://www.youtube.com/watch?v=<id>&t=<secondes>s` la retrouve.
2. **Photos libres** : Wikimedia Commons par catégorie de virage (API publique) ; seules les photos **CC0** ont été
   téléchargées (vignettes 1280 px) pour la planche de Monaco.
3. **Cartes** : extrait OpenStreetMap par l'API 0.6 (Overpass était saturé ce jour-là), analysé hors ligne : étages et
   hauteurs des bâtiments près de chaque virage, emprises, longueur du tunnel.
4. **Comparaison avec le jeu** : le jeu **n'a pas été relancé** (refactor en cours dans le même dossier) ; comparaison
   avec les captures existantes de `Projet-Front/design/` (2026-11-30 au 2026-12-13), copiées et datées. Cadrages
   différents (caméra de poursuite contre caméra d'arceau) : à refaire une fois le refactor terminé.

Outils de la recherche (hors dépôt) : `design/2026-12-14/references/outils/` (`sheet.py` planches contact,
`osm_anchors.py` résumé OSM par virage, `osm_bbox.py` mesures OSM d'une boîte, `commons_cat.sh`, `commons_dl.sh` et `commons_resume.py` Commons, `vague1.py` planches courtes, `planche.py` planches HTML).

## Règles d'usage

- **Rien de ces images ne va dans le jeu ni dans le dépôt versionné** : elles sont dans `design/` (ignoré par git).
- Vidéos YouTube : droits de la F1, **regardées seulement**.
- Commons CC0 : libre ; CC BY / CC BY-SA : attribution (et partage à l'identique pour BY-SA) si un jour une image ou un
  tracé dérivé en sort ; ce n'est pas le cas aujourd'hui.
- OpenStreetMap (ODbL) : **mesure de référence seulement**. Dylan a refusé la mention « © contributeurs OpenStreetMap »
  (2026-12-01) : ne rien copier dans le jeu (contour, emprise) sans trancher la mention avec lui.
- Marques vues sur les vidéos : décrites par leur couleur et leur place, jamais recopiées. Les pubs du jeu restent
  « SPEEDTRACK PADDOCK » ou `[À FOURNIR]`.

## Fait

Vagues 2 et 3 (2026-12-15) : même format court que la vague 1. Ce qui revient partout : hors `live`, chaque circuit
garde le décor d'avant (herbe et pins), alors que **presque aucun circuit réel n'a de pins au bord de la piste** ;
cinq séances de pole se courent **de nuit** (Singapour, Las Vegas, Sakhir, Lusail, Abou Dhabi) et le jeu n'a pas de
nuit ; le **relief de la piste** est déjà dans le jeu pour les 24 circuits, live ou non (`lib/relief-data.js` servi par
`app/api/circuit/[circuitKey]/route.js`) ; le sol autour suit la piste de près puis rejoint un niveau plat à partir
de 140 m (`TERRAIN.flat`, `lib/terrain.js`) : pas de collines ni de crêtes propres au lieu (Spa, Spielberg, cuvettes
de Hongrie et d'Interlagos, dunes de Zandvoort). Pas de **dévers** non plus : la piste n'a pas de pente transversale
(le « dévers » de `lib/car-physics.js` est la pente longitudinale vue de biais).

| Circuit | Fichier | Planche (ignorée par git) | Onboard | Photos | Carte | Jeu comparé |
|---|---|---|---|---|---|---|
| Monaco | `monaco.md` (détaillé, virage par virage) | `design/2026-12-14/references/monaco.html` | Norris 2025, toutes les 2 s | Commons CC0, 28 photos, 10 virages | OSM | captures existantes, 7 virages sur 14 (+ sortie de Sainte-Dévote) |
| Singapour | `singapour.md` | `.../singapour.html` | Russell 2025, 4 s | catégorie listée, pas triée | non | non (hors `live`, pas de capture) |
| Las Vegas | `las-vegas.md` | `.../las-vegas.html` | Norris 2025, 4 s | presque rien sur Commons | non | non |
| Bakou | `bakou.md` | `.../bakou.html` | Verstappen 2025, 4 s | catégorie introuvable | non | non |
| Djeddah | `djeddah.md` | `.../djeddah.html` | Verstappen 2025, 4 s | catégorie introuvable | non | non |
| Silverstone | `silverstone.md` | `.../silverstone.html` | Verstappen 2025, 4 s | Commons 406 fichiers (CC BY-SA surtout) | OSM (Wing, tribunes) | non |
| Monza | `monza.md` | `.../monza.html` | Verstappen 2025, 4 s | Commons 52 fichiers, 4 domaine public/CC0 | OSM (stands, tribunes) | non |
| Spa-Francorchamps | `spa.md` | `.../spa.html` | Norris 2025, 4 s | Commons 115 fichiers, 7 CC0 | OSM (stands, tribunes, forêt) | non |
| Suzuka | `suzuka.md` | `.../suzuka.html` | Verstappen 2025, 4 s | Commons 111 fichiers, 9 CC0 | non | non |
| Melbourne | `melbourne.md` | `.../melbourne.html` | Norris 2025, 4 s | Commons « Albert Park and Lake » 48 (11 domaine public) | non | non |
| Shanghai | `shanghai.md` | `.../shanghai.html` | Piastri 2025, 4 s | Commons 29 (4 domaine public) | non | non |
| Sakhir | `sakhir.md` | `.../sakhir.html` | Piastri 2025, 4 s | Commons 21 (1 CC0, 1 domaine public) | non | non |
| Miami | `miami.md` | `.../miami.html` | Verstappen 2025, 4 s | Commons 3 (1 CC0) | non | non |
| Imola | `imola.md` | `.../imola.html` | Piastri 2025, 4 s | Commons 50 (25 domaine public) | non | non |
| Barcelone | `barcelone.md` | `.../barcelone.html` | Piastri 2025, 4 s | Commons « Circuit de Catalunya » 165 | non | non |
| Montréal | `montreal.md` | `.../montreal.html` | Russell 2025, 4 s | Commons 30, aucun CC0 | non | non |
| Spielberg | `spielberg.md` | `.../spielberg.html` | Norris 2025, 4 s | Commons « Red Bull Ring » 34, aucun CC0 | non | non |
| Hongrie | `hongrie.md` | `.../hongrie.html` | Leclerc 2025, 4 s | Commons 94 (3 CC0) | non | non |
| Zandvoort | `zandvoort.md` | `.../zandvoort.html` | Piastri 2025, 4 s | Commons 17 (3 CC0, 4 domaine public) | non | non |
| Austin | `austin.md` | `.../austin.html` | Verstappen 2025, 4 s | Commons 45 (2 CC0), sous-catégorie de la tour | non | non |
| Mexico | `mexico.md` | `.../mexico.html` | Norris 2025, 4 s | Commons 38 (11 CC0) | non | non |
| Interlagos | `interlagos.md` | `.../interlagos.html` | Norris 2025, 4 s | Commons « Autódromo de Interlagos » 94 | non | non |
| Lusail | `lusail.md` | `.../lusail.html` | Piastri 2025, 4 s | Commons « Losail… » 8, aucun CC0 | non | non |
| Abou Dhabi | `abou-dhabi.md` | `.../abou-dhabi.html` | Verstappen 2025, 4 s | Commons 29, aucun CC0 | non | non |

## Reste à faire

- **Monaco** : refaire les mêmes cadrages dans le jeu (Sainte-Dévote, Beau Rivage, Mirabeau, Portier, chicane, Rascasse, Noghès
  sans capture) ; seconde vidéo pour la place du Casino et la teinte du tunnel ; hauteur réelle du grillage.
- **Vague 1** : identifier les virages un par un sur l'onboard (aujourd'hui des tranches de 16 s), trier les photos
  Commons par licence, extraits OSM, captures du jeu avec `?decor=<slug>`.
- **Vagues 2 et 3 (2026-12-15, les 19 autres circuits)** : mêmes manques que la vague 1 ; catégories Commons
  listées (nombre de fichiers, licences) mais pas triées photo par photo ; **extraits OSM faits seulement pour
  Silverstone, Monza et Spa** (16 circuits sans mesure OSM) ; repères à capturer de près (pont de Suzuka, tour d'Austin, hôtel d'Abou Dhabi, Raidillon).
- Les 24 circuits ont maintenant leur fiche : il n'y a plus de circuit « pas commencé ».

## Limites rencontrées

- Le navigateur de test est **partagé avec d'autres agents** : un autre agent a navigué dans l'onglet courant pendant la
  capture ; la recherche s'est faite dans un onglet à part.
- L'intégration YouTube (`youtube-nocookie`) refuse la lecture (erreur 153) ; la page normale fonctionne.
- Publicités avant certaines vidéos (jusqu'à 90 s, une non passable) : une première série de Las Vegas, Bakou et
  Djeddah a capturé la publicité ; refaite.
- Overpass saturé ; recherche plein texte de Commons saturée : contournés par l'API OSM 0.6 et les catégories Commons.
- 2026-12-15 : YouTube a répondu une fois par sa page « sorry » (contrôle anti-robot) après une série de recherches ;
  pas de contournement, reprise un peu plus tard une vidéo par appel, sans autre incident. L'API Commons a ensuite
  limité les requêtes (réponses vides) ; relue plus tard avec une pause entre les appels, sans problème. Les noms de
  catégorie avec accents passent mal par la ligne de commande Windows : `commons_resume.py` les encode lui-même.
- Décalage entre le chrono incrusté et le temps vidéo : de −1,1 s à −5,8 s selon la vidéo, noté dans chaque fiche.
- La raceway OSM de Monaco est incomplète (tronçons manquants) : pas de longueur de tour tirée d'OSM.
