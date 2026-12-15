# Décor par circuit : guide des agents de vague

Dylan veut un décor fidèle pour chaque circuit, comme Monaco. Le travail se fait par vagues de 4 agents, un agent par circuit. Ce guide dit comment le décor est construit, ce que chaque agent a le droit de toucher et comment il rend son travail. Il date du découpage du 2026-12-14 (voir DECISIONS).

## 1. Comment le décor d'un circuit est fait

Le jeu ne connaît d'un circuit que sa ligne centrale (tracé MultiViewer). Tout le reste en est déduit :

1. `lib/drive-track.js` : la piste (points tous les 2,5 m, abscisse `s` en mètres depuis la ligne de départ, `offsetPoint` pour s'écarter à droite ou à gauche).
2. `lib/circuit-features.js` : vibreurs, gravier, murs. En ville, une glissière continue à 1,9 m du bord.
3. `lib/circuit-scenery.js` (`getScenery`) : portique, stands, tribunes, panneaux de freinage, pubs, arbres, **repères** et, en ville, immeubles. Ce sont aussi ces emprises qui arrêtent la voiture (`hitsScenery`).
4. `lib/terrain.js` : le sol autour de la piste, avec le relief OpenF1.
5. `components/drive-*.js` : le dessin three.js de tout cela, assemblé par `components/drive-mode.js`.

Ce qui change d'un circuit à l'autre est dans **deux fichiers par circuit** :

- `lib/circuits/<slug>.js` : les données, sans aucun import (un test le vérifie, pour éviter les cycles avec les modules partagés) :
  - `key` : numéro OpenF1 et MultiViewer, `slug`, `name`, `country` (ne pas changer) ;
  - `setting` : le cadre (`urban`, `semiville`, `park`, `forest`, `plain`, `desert`). `urban` a du code (immeubles, glissière, sol de dalles, pas d'arbres) ; `semiville` (2026-12-15) est un circuit permanent dans une ville (partie 5 bis) ; les autres gardent l'herbe et les pins, sauf réglage du circuit (partie 5 bis : `trees`, `grass`, `relief`, `water`…) ;
  - `live` : `true` seulement quand Dylan a validé le décor (voir la partie 4) ;
  - `palette` : couleurs des immeubles et du sol d'une ville (`walls`, `tall`, `roofs`, `ground`), plus éventuellement `style` (`riviera`, `tower` ou `pierre`, façade de pierre claire à hautes fenêtres sans volets et corniches, partie 5 bis), `floors`, `tallest`, `gables`. `null` : teintes neutres ;
  - `landmarks` : les repères (partie 3) ;
  - `sources` : les références lues, `{ what, where, licence, used }`.
- `components/circuits/<slug>.js` : le dessin des repères du circuit, une fonction par `kind`. Il reçoit `kit`, les outils partagés de `components/drive-landmarks.js` : `THREE`, `road`, `resources` (tout ce qui est créé y est ajouté, pour être libéré), `batch` (pièces réunies par matière : `batch.box(matière, origine, { w, h, d, x, y, z, tiltX, tiltZ }, couleur)` et `batch.add(matière, géométrie, origine, position, couleur)`), `tone(hex, écart)`, `footing(emprise)` (altitude du sol sous l'emprise), `body(...)` (corps d'un grand bâtiment), `random`, `groundY`, `swappable(url, matière plate)` (modèle `.glb` qui remplace le dessin en code une fois chargé, comme la Piscine de Monaco), `material` et `materials` (ajouter une matière sous un nom à soi), `shapes` (`pyramid`, `dome`, `gable`), `BAY`, `FOUNDATION`. Exemples : `components/circuits/las-vegas.js` (court), `components/circuits/monaco.js` (complet).

Les deux registres `lib/circuits/index.js` et `components/circuits/index.js` importent déjà les 24 fichiers : on n'y touche pas.

Les 24 circuits :

| slug | numéro | nom OpenF1 | cadre | état au 2026-12-14 |
|---|---|---|---|---|
| melbourne | 10 | Melbourne | park | vide |
| shanghai | 49 | Shanghai | plain | vide |
| suzuka | 46 | Suzuka | forest | vide |
| sakhir | 63 | Sakhir | desert | vide |
| djeddah | 149 | Jeddah | urban | profil de ville (2026-12-06), hors `live` |
| miami | 151 | Miami | semiville | vide |
| imola | 6 | Imola | forest | vide |
| monaco | 22 | Monte Carlo | urban | **validé (`live`), figé** |
| barcelone | 15 | Catalunya | plain | vide |
| montreal | 23 | Montreal | park | vide |
| spielberg | 19 | Spielberg | forest | vide |
| silverstone | 2 | Silverstone | plain | vide |
| spa | 7 | Spa-Francorchamps | forest | vide |
| hongrie | 4 | Hungaroring | plain | vide |
| zandvoort | 55 | Zandvoort | plain | vide |
| monza | 39 | Monza | forest | vide |
| bakou | 144 | Baku | urban | profil de ville (2026-12-06), hors `live` |
| singapour | 61 | Singapore | urban | profil de ville et Singapore Flyer (2026-12-06), hors `live` |
| austin | 9 | Austin | plain | vide |
| mexico | 65 | Mexico City | semiville | vide |
| interlagos | 14 | Interlagos | semiville | vide |
| las-vegas | 152 | Las Vegas | urban | profil de ville et Sphere (2026-12-06), hors `live` |
| lusail | 150 | Lusail | desert | vide |
| abou-dhabi | 70 | Yas Marina | desert | vide |

Les cadres sont un jugement de Claude du 2026-11-28, à corriger par Dylan : un agent peut proposer un autre cadre dans son rapport, avec ses raisons.

## 2. Ce qu'un agent de circuit a le droit de toucher

Chaque agent travaille dans **sa propre copie git** (`git worktree`), jamais dans un dossier où travaille un autre agent.

**Ses fichiers, et seulement eux** (`<slug>` = son circuit) :

- `lib/circuits/<slug>.js` et `components/circuits/<slug>.js` ;
- `tests/circuits/<slug>.test.js` (à créer) ;
- `docs/circuits/<slug>.md` (à créer : sources, décisions datées, ce qui reste) ;
- `public/models/<slug>-*.glb` et `scripts/models/<slug>-*.sculta` s'il fait un modèle ;
- `design/<date>/<slug>/` pour ses captures et sa page de choix (dossier ignoré par git).

**Interdit** : tout le reste. En particulier les deux registres, `lib/circuits/monaco.js` et `components/circuits/monaco.js`, les modules partagés (`lib/circuit-scenery.js`, `lib/circuit-features.js`, `lib/landmarks.js`, `lib/city-layout.js`, `lib/terrain.js`, `lib/pit-lane.js`, `lib/ad-*.js`, `components/drive-*.js`…), les données de test partagées (`tests/fixtures/`), les tests des autres, `docs/DECISIONS.md` et `docs/ETAT.md` (l'orchestrateur les tient à jour d'après les rapports), `package.json`.

Les modules propres à Monaco restent à leur place et ne s'activent que pour lui : `lib/harbour.js` (port), `lib/tunnel.js`, `lib/monaco-surroundings.js` (mer, ville en gradins), `lib/yachts.js`, `MONACO_PIT` de `lib/pit-lane.js`, et leurs dessins `components/drive-harbour.js`, `drive-tunnel.js`, `drive-surroundings.js`.

**Si le circuit a besoin d'un changement partagé** (de l'eau ailleurs qu'à Monaco : lac de Melbourne, bassin de Montréal, mer de Bakou ou de Djeddah, marina d'Abou Dhabi ; un cadre `park`, `forest` ou `desert` qui dessine vraiment quelque chose ; la nuit ; un tunnel ; un relief retouché ; une voie des stands réelle) : ne pas le faire. L'écrire dans le rapport, partie « Demandes de changement partagé », avec ce qu'il faudrait et pourquoi. L'orchestrateur le fera une fois pour tous.

## 3. Ajouter un repère

Un repère est un bâtiment ou un lieu reconnaissable, posé le long de la piste : il a une emprise rectangulaire au sol, solide (la voiture s'y arrête), et rien d'autre ne se pose dessus (immeubles, tribunes, arbres s'écartent).

1. Dans `lib/circuits/<slug>.js`, ajouter un objet à `landmarks`. L'**ordre compte** : chaque repère est posé en tenant compte des précédents, et les immeubles d'une ville sont tirés après eux.
   - `id` : unique dans le circuit ; `kind` : le nom du dessin ; `floors` : étages (0 pour un jardin, une place).
   - Où le poser, une façon au choix :
     - `side: 'left' | 'right', s` : le long de la rue, façade à `near` m derrière la glissière au plus près ; la façade peut reculer de `close` m (16 par défaut), sinon le bâtiment est raccourci ; `length` le long de la piste, `depth` vers l'extérieur. Exemple : le Café de Paris.
     - `plot: { s, side, length, depth, reach }` : le terrain libre le plus proche du point `s`, du côté `side`, dans un rayon `reach` (90 m par défaut). Pour les grands volumes loin de la route. Exemples : la Sphere, le Singapore Flyer.
     - `facing: { s, side, behind, gap }` : tourné vers le point `s` (le sommet d'un virage), éventuellement derrière un autre repère. Exemple : la place du Casino.
     - `over` : sur la voûte du tunnel de Monaco, ou `over: { s, length, depth }` au-dessus de la piste à l'abscisse `s` (partie 5 bis).
   - Hors ville, le repère reste au-delà du plus large dégagement possible (environ 19 m du bord de piste) : pas de bâtiment dans le gravier.
   - Options : `clear` (m laissés libres autour, pour qu'on le voie depuis la route ; avec toutes les façons de poser sauf `over`), `silhouette` (jamais retiré avec la distance), `group` (partie 5 bis), `late` (posé après la ville : il retire les immeubles qu'il touche au lieu de tout décaler), `pitMargin` (marge à la voie des stands, 6 m par défaut).
   - En commentaire au-dessus : la source de la position, du côté et des tailles, et ce qui est un jugement.
2. Dans `components/circuits/<slug>.js`, ajouter la fonction `kind(landmark)` à l'objet renvoyé. Elle reçoit l'emprise posée (`x`, `z`, `rotation`, `length`, `depth`, `floors`, `side`, `s`) ; la façade est du côté `-z` local (vers la piste). Ne rien dessiner qui dépasse de l'emprise au sol.
3. Un repère trop loin (plus de 800 à 900 m de la voiture) n'est plus dessiné ; rien de spécial à faire.

## 4. Entrer dans LIVE

Un circuit hors `live` garde le décor générique pour tout le monde. Pour voir son travail :

- dans le jeu : **`/garage?decor=<slug>`** (plusieurs : `?decor=bakou,las-vegas`). L'essai ne vaut que pour la page ouverte, rien n'est enregistré ;
- dans les tests : `withDecor('<slug>', () => …)` de `tests/helpers/circuit.js`, avec une piste chargée dans la fonction (`loadCircuit('<slug>')`).

`live: true` ne se met **que sur décision explicite de Dylan**, après avoir vu les captures ou la page de choix. Un agent de vague ne le met jamais : il le propose dans son rapport. (Le test `tests/circuits-registry.test.js` vérifie que seul Monaco est `live` ; l'orchestrateur le met à jour à chaque validation.)

## 5. Vérifier

Avant de dire que c'est fini, dans sa copie :

1. `npm test` : **tous** les tests passent, y compris `tests/monaco-freeze.test.js` (le décor de Monaco ne doit pas bouger d'un centimètre) et `tests/circuits-registry.test.js` (forme du fichier, aucun import, chaque repère trouve sa place en essai).
2. Ses propres tests dans `tests/circuits/<slug>.test.js` : chaque repère posé du bon côté, près du bon virage, loin de la piste, hors de la voie des stands ; une ville a des immeubles à sa hauteur ; rien dans l'eau ni sur un autre tronçon. Modèle : `tests/city-settings.test.js`.
3. `npm run lint` sans erreur, puis `npm run build`.
4. Captures avant et après, en essai, avec l'outil partagé (le build doit être fait) :
   `node tools/decor/capture.mjs --circuit <slug> --decor --s 0,800,1600 --out design/<date>/<slug>/apres --port <port> --frames`.
   Un port par agent (3301, 3302, 3303, 3304) : Chrome prend le port + 1000. L'outil lance et arrête lui-même le serveur et Chrome (avec leurs processus enfants) ; vérifier qu'aucun ne reste ouvert. Depuis le 2026-12-15, les objets lointains sont retirés d'après la caméra de la capture (crochet `window.__decorCamera` de `components/drive-mode.js`, inerte sans l'outil) : toutes les abscisses du tour se capturent. Options : `--query "ciel=soir"` (paramètres d'adresse en plus), `--aim 90,-90` (vues « visee<angle> » prises de la route et tournées de l'angle donné, 90 = à gauche, `--aim-up` m de visée vers le haut, 25 par défaut). L'ombre reste centrée sur la voiture : loin d'elle, pas d'ombre portée. Le tracé est redemandé quelques fois si `/api/circuit` échoue un instant.
5. Console : le `rapport.json` des captures doit avoir `"console": []`.
6. Durée d'image : ajouter `--frames` à la commande des captures (180 images à la dernière vue). Chrome sans écran est calé sur l'écran, environ 16,7 ms : la mesure attrape un décor qui fait tomber sous 60 images/s, rien en dessous. Comparer avec la même mesure faite avant son travail (Monaco, vue haute à s 2930 : 16,6 ms en moyenne, 17,4 ms au 95e centile le 2026-12-14). Rien ne remplace un essai sur téléphone : le dire « non vérifié ».

## 5 bis. Capacités communes (2026-12-15)

Champs **facultatifs** du fichier `lib/circuits/<slug>.js`, lus par `circuitOptions(track)` de `lib/circuit-setting.js` : ils ne valent que si le décor du circuit est dessiné (LIVE ou essai `?decor=`). Sans le champ, rien ne change (empreinte du décor des 24 circuits et du fictif identique, `tests/monaco-freeze.test.js` inchangé, `tests/common-capabilities.test.js` vérifie que Monaco n'en a aucun). Tous les réglages chiffrés posés le 2026-12-15 sont des jugements de Claude, à valider.

| Champ | Effet | Code | Exemple (en essai) |
|---|---|---|---|
| `silhouette: true` (sur un repère) | dessiné dans son propre lot, gardé jusqu'au bout de la brume (`fog.far`, 1 800 à 1 900 m) au lieu de 900 m ; au-delà il serait une tache claire en dôme sur le ciel | `components/drive-landmarks.js` | Sphere, Marina Bay Sands, Flame Towers |
| `night: true` | ambiance `NIGHT` (« B, nuit pleine » de Dylan : ciel noir, lumière froide et haute des projecteurs), mâts de projecteurs tous les 34 m de chaque côté derrière les murs, fenêtres allumées (38 à 46 % des fenêtres, motif sur 4 × 4 travées) sur les immeubles et les façades partagées des repères. Depuis le 2026-12-15 : **halo** additif doux à la tête de chaque mât (`HALO` de `components/drive-night.js`) et **éclairage de piste** (`trackLight` de `lib/night.js`) : l'asphalte et les lignes de bord ne sont plus d'un seul ton, un bassin de lumière sous chaque mât et une piste plus sombre au milieu (`POOL` : plancher 0,30, portée 5 m le long de la piste et 10 m en travers, jugements ; effet discret en vue route, piste surtout plus sombre). `?ciel=` passe devant l'ambiance mais pas l'éclairage de piste (`?ciel=jour` avec `night` laisse l'asphalte tacheté : usage d'essai seulement). | `lib/ambiance.js` (`NIGHT`, `ambianceFor`), `lib/night.js`, `components/drive-night.js`, `components/drive-road.js` | Singapour, Las Vegas, Djeddah (déjà dans leur fichier) ; à mettre pour Sakhir, Lusail, Abou Dhabi |
| `sky: 'couvert'` (ou `'soir'`) | ambiance de la table `AMBIANCES` propre au circuit | `lib/ambiance.js` | Spa, Silverstone (à mettre dans leur fichier) |
| `grass: { lush, dry }` | teintes de l'herbe (bandes de tonte gardées) | `components/drive-terrain.js`, `components/drive-road.js` | Suzuka jaune-brun (à mettre) |
| `trees: { density, conifers, landmarkGap }` | `density` 0 à 1 : part des arbres génériques gardés (0 : aucun) ; `conifers` 0 à 1 : part approximative de résineux (par défaut environ 40 %) ; `landmarkGap` m : les arbres s'approchent d'un repère jusqu'à ce nombre de mètres de son **emprise** au lieu du cercle `longueur / 2 + profondeur + 8` | `lib/scenery-layout.js`, `lib/circuit-scenery.js` | Silverstone `{ density: 0.5, conifers: 0.1, landmarkGap: 6 }` ; Spa (La Source) |
| `relief: { hills, bowl, margin }` | `hills` : collines ou creux `{ s, side, distance, height, radius, length, turn }`, ajoutés au sol au-delà de 30 m de la piste (jamais sous elle) ; `bowl` : m dont le sol remonte en s'éloignant du circuit (cuvette) ; `margin` : grille du sol plus large pour une colline lointaine | `lib/terrain.js` | Bakou : colline des Flame Towers (40 m, hauteur [À FOURNIR]) ; Spa, Spielberg, Interlagos (`bowl`) à mettre |
| `water: [{ id, side, from, to, quay, width, below }]` | plan d'eau le long de la piste : rive à `quay` m de l'axe, `width` m de large (coupée là où un autre tronçon est plus proche), surface `below` m sous le point le plus bas du tronçon ; rien ne s'y pose, la voiture s'arrête au bord, le sol y est creusé, la grille du sol s'étend jusqu'à lui | `lib/water.js`, `components/drive-water.js`, `lib/terrain.js`, `lib/circuit-scenery.js` | Marina Bay, mer Rouge, Caspienne ; lac de Las Vegas : reste le repère `lac` |
| `stands: false` | tribunes génériques et leurs bâches retirées (leur place reste prise : rien d'autre ne bouge) ; le circuit déclare ses vraies tribunes en repères | `lib/circuit-scenery.js` | Silverstone |
| `kerbs: ['#…', '#…']` | couleurs des vibreurs en alternance (au moins deux) | `components/drive-road.js` | Djeddah vert et blanc ; Spa rouge et jaune (à mettre) |
| `walls: { style, fence, wraps }` (villes) | variante des murs de rue. `style: 'beton-rouge-blanc'` (**choix de Dylan du 2026-12-15, point 7.4**) : mur de béton bas (1,25 m) peint en blocs rouges et blancs de 5 m, grenu, sali et rayé par les roues (texture `barrierTexture`), grillage de 3,4 m au-dessus sur poteaux penchés de 0,4 m vers la piste ; activé à Singapour, Las Vegas, Bakou et Djeddah. `style: 'beton'` : béton gris, grillage (`fence`), bâches unies par tronçon de 120 m (`wraps`). Sans le champ : le rouge et blanc lisse, la signature de Monaco (choix de Dylan du 2026-12-09, ne pas y toucher) | `components/drive-road.js`, `components/drive-textures.js` | Singapour, Las Vegas, Bakou, Djeddah |
| `runoff` (m, hors ville) | écart entre le bord de piste et un repère, à la place de 25,4 m (le plus large gravier) | `lib/landmarks.js` | Monza (à mettre) |
| repère : `clear` avec `side` + `s` ou `facing` | place libre autour, comme avec `plot` | `lib/landmarks.js` | Sphere à 117 m (`tests/city-settings.test.js` accepte maintenant une emprise de 100 à 157 m) |
| repère : `over: { s, length, depth }` | au-dessus de la piste à l'abscisse `s` (passerelle, pont, podium) : la voiture passe dessous ; le dessin pose ses appuis hors de la piste | `lib/landmarks.js` | à mettre : Silverstone, pont du huit de Suzuka, Serraglio et podium de Monza, pont de Spa (s ≈ 820) |
| repère : `group: '<nom>'` | les repères d'un même groupe peuvent se toucher (emprise non rectangulaire en plusieurs rectangles) | `lib/landmarks.js` | — |
| `setting: 'semiville'` (2026-12-15, retour de Dylan 7.3) | circuit permanent dans une ville : herbe et arbres comme hors ville, vibreurs et gravier de dégagement, tribunes et voie des stands ; **aucun immeuble générique près de la piste** (`city` ne contient que des repères) ; les repères se posent comme en ville (écart `near` compté depuis la glissière, `CLEAR`) sauf si le circuit donne son `runoff`. La ville ne se voit qu'au loin : pâtés de petits immeubles (3 à 8 étages, quelques tours isolées jusqu'à 22) posés par plaques entre 620 et 1 750 m de la piste, teintes de `palette` assombries, une seule géométrie instanciée, la brume les efface | `lib/skyline.js` (module pur, testé), `components/drive-skyline.js`, `lib/circuit-setting.js`, `lib/landmarks.js` | Interlagos, Mexico, Miami. Interlagos garde ses repères réels (Vila Autódromo, réservoirs, kartodrome…) : à Dylan de dire s'il les veut |
| `palette.style: 'pierre'` (2026-12-15, Singapour 2 B, Bakou) | façade « pierre et hautes fenêtres » : pierre claire à assises, haute fenêtre étroite sans volets dans un encadrement saillant, corniche à chaque étage, rez-de-chaussée à bossages et haute vitrine (textures `stoneFacadeTexture` et `stoneShopTexture`) ; la teinte de chaque immeuble vient de `palette.walls`. Les fenêtres s'allument de nuit. Pour un repère : `body(origin, { …, stone: true })` ou les matières `pierre` et `pierreRez` du kit. Pas activé : c'est le fichier du circuit qui le choisit | `components/drive-city.js`, `components/drive-landmarks.js`, `components/drive-textures.js`, `components/drive-night.js` | à mettre : Singapour (variante B), Bakou |
| écran LED animé (`createLedScreen`, 2026-12-15, retour de Dylan 6.2) | matière lumineuse (`MeshBasicMaterial` : brillante la nuit, visible le jour) peinte sur un canevas redessiné 12 fois par seconde : planète à anneaux, rubans, pleine lune, feux d'artifice, anneaux ; aucun logo ni texte ; fondu entre scènes de 8 s ; redessiné seulement à moins de 1 900 m et arrêté si `prefers-reduced-motion`. Un dessin le branche avec `createLedScreen(THREE, resources, centre)` puis `animate(screen.update)` (`animate(fn)` est dans le kit : `fn(camera)` à chaque image). `?led=<secondes>` fige la scène (4 planète, 12 rubans, 20 lune, 28 feux, 36 anneaux) pour les captures. Exception voulue à « pas d'écran allumé » pour la Sphere | `components/drive-led-screen.js`, `components/drive-landmarks.js` | Sphere de Las Vegas (la seule du jeu : `tests/common-capabilities.test.js`) |

Pas encore fait (changements partagés à venir) : bâtiment des stands propre au circuit (le Wing de Silverstone : le bâtiment générique porte les garages et leurs couleurs d'écurie), public sur les tribunes déclarées en repères, haies, essences autres que feuillus et résineux (palmiers), dégagements peints (Spa vert, Austin, Miami, Abou Dhabi, Lusail), repère solide seulement là où il est dessiné, largeur de piste variable (Bakou 7,6 m : touche à la physique).

## 6. Règles de contenu

- **Références réelles et libres** : Wikidata (CC0) pour les positions et les nombres, Wikipédia pour les faits (pas de texte recopié), photos Wikimedia Commons **lues seulement** (jamais copiées dans le dépôt), OpenStreetMap (ODbL) en citant l'objet. Chaque source va dans `sources` et en commentaire à côté de la donnée qu'elle justifie.
- **Ce qui manque** : `[À FOURNIR]` dans le commentaire et dans le rapport (plan, photo, taille), jamais une valeur inventée présentée comme vraie. Un jugement de Claude est écrit comme tel.
- **Aucune marque** : pas de logo, de nom de sponsor, d'enseigne, d'écran allumé (seule exception, voulue par Dylan le 2026-12-15 : l'écran LED de la Sphere, sans logo ni texte), de pub inventée. Volumes nus. Les pubs du jeu sont gérées à part (`lib/ad-slots.js`) : ne pas en ajouter.
- **Aucun faux contenu** : pas de faux panneaux, faux noms de bâtiments, faux chiffres.
- **Pas de choix de direction artistique** : couleurs, silhouettes, densité sont proposées en 2 ou 3 variantes vraiment différentes sur une page de choix jetable (`design/<date>/<slug>/choix.html`, points numérotés, actuel et options côte à côte, retours gardés dans le navigateur, bouton « Copier mes retours »). Dylan tranche.
- Règles anti « look IA » de Dylan (`~/.claude/studio/ANTI_IA.md`) pour tout texte et tout visuel. Textes en français.
- Pas de commit, pas de push. Pas d'installation d'outil ni de dépense sans accord de Dylan.

## 7. Le rapport

Court, en français, dans cet ordre :

1. **Circuit** : slug, ce qui a été construit (repères, profil de ville), en une ou deux phrases.
2. **Sources** : la liste, avec ce que chacune justifie ; les `[À FOURNIR]`.
3. **Jugements de Claude** à faire valider, et la page de choix s'il y en a une.
4. **Vérifié** : nombre de tests (avant et après), lint, build, captures (chemins), console. **Non vérifié** : ce qui ne l'a pas été (téléphone, durée d'image, vue depuis la route d'un repère…).
5. **Demandes de changement partagé** (partie 2), ou « aucune ».
6. **Proposition pour `live`** : oui ou non, et pourquoi.
7. **Fichiers créés ou modifiés** : la liste complète. Elle ne doit contenir que des fichiers de la partie 2.
8. **Entrées proposées pour DECISIONS et ETAT** : le texte, daté, que l'orchestrateur reportera.
