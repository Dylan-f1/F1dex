# Spec : dessin en Rust dans le navigateur (tranche 7, prototype)

Rédigée le 2026-12-17 par Claude (chantier `rendu`), **avant le code** pour les sections 1 à 4. Les résultats sont en
section 5, ajoutés après. **Dylan tranche** : le jeu par défaut ne change pas.

> **Mise à jour du 2026-12-24.** Le repli WebGL2 est retiré : sans WebGPU, three.js continue. Le halo des projecteurs est
> dessiné. Attente et mémoire ont été reprises : chiffres en section 6. Les sections 1 à 5 gardent le texte d'origine.

## 1. Question

Un dessin en Rust (wgpu compilé en WASM, WebGPU avec repli WebGL2) peut-il donner un rendu nettement plus réaliste que
le three.js actuel, dans le navigateur, sans perdre en fluidité ? Réponse attendue : oui ou non, avec des chiffres.

Ce que le prototype ne peut **pas** prouver à lui seul : que Rust soit la cause du gain. Les techniques d'image (matières,
occlusion, ombres cuites) sont des shaders et des précalculs ; three.js pourrait en recevoir une partie. Le rapport doit
séparer ce qui vient du langage, ce qui vient de WebGPU et ce qui vient des techniques.

## 2. Architecture

```
lib/ (décor calculé, JS ou noyau Rust)
   └─ components/drive-*.js construit les maillages (three.js, sans les envoyer à la carte graphique)
        └─ components/rendu-pont.js   lit la scène une fois : sommets, matières, instances
             └─ engine/rendu-web/ (Rust → WASM, wgpu 31)   dessine dans son propre <canvas>
```

- **Crate** `engine/rendu-web/`, séparée du noyau de calcul : wgpu ne doit pas alourdir `paddock_noyau.wasm`.
- **Activation** : `/garage?rendu=rust`. Sans le réglage, ni le WASM ni le pont ne sont téléchargés. En cas d'échec
  (pas de WebGPU ni de WebGL2, WASM bloqué), avertissement dans la console et three.js continue.
- **Garage (showroom)** : toujours three.js. Le canevas Rust n'apparaît qu'en conduite.
- **Frontière** : au chargement, des tableaux à plat (positions, normales, uv, couleurs, indices, matrices
  d'instances). À chaque image, un seul appel avec la caméra, le soleil, les matrices des objets qui bougent (voiture,
  roues, mécaniciens) et la visibilité.
- **WebGPU seul** depuis le 2026-12-24 (le repli WebGL2 figeait la page 58 s). L'adaptateur est cherché avant tout
  téléchargement : sans WebGPU, three.js continue aussitôt.

### Techniques retenues (et pourquoi)

| Technique | Coût par image | Pourquoi |
|---|---|---|
| Ombre du décor **cuite une fois** (le soleil ne bouge pas), ombre de la voiture à part | presque nul | three.js redessine ±80 m de ville dans la carte d'ombre à chaque image |
| Occlusion ambiante **cuite une fois** : part de ciel visible, calculée sur une carte de hauteurs de la ville | 2 lectures de texture | assombrit le pied des murs et le fond des rues ; un SSAO coûterait une passe plein écran |
| Matières générées au chargement (couleur, normale, rugosité, creux) | 2 à 3 lectures | asphalte, dalles, enduit, pierre, tuiles, métal peint ; aucun fichier à télécharger |
| Fenêtres **en creux** calculées dans le shader (vitre reculée, tableau, ombre du linteau) | un branchement | relief des façades sans un triangle de plus |
| Corniches, bandeaux, balcons en vraie géométrie, créés en Rust à partir des emprises de la ville | quelques triangles | silhouettes et ombres portées, d'après les photos de Monaco |
| Brume selon la direction du soleil, correction tonale dans le shader | nul | pas de passe de plus, l'anticrénelage reste juste |

Écartés : halo (*bloom*), reflets d'écran, flou : coûteux sur un GPU intégré et contraires à la DA (« pas de rendu 3D
glossy », pas de halo).

## 3. Porté / pas porté

| Porté dans le prototype | Repris tel quel par le pont | Pas porté |
|---|---|---|
| piste, sol, vibreurs, glissières, murs, immeubles de Monaco, ciel, brume, ombres | voiture et livrée, stands, mécaniciens, repères, port, tunnel, arbres, panneaux (matière simple) | showroom, autres circuits (dessinés par le pont, pas réglés), physique, HUD, son |

Les maillages restent construits par three.js côté JS : le prototype prouve le **dessin**. Retirer three.js demanderait
de porter aussi la construction des maillages et le chargement du `.glb`.

**Portage sur le jeu actuel (2026-12-24).** Le tableau ci-dessus décrit le prototype. Depuis :

- le noyau de calcul Rust n'est pas dans cette branche : seul le dessin y est ;
- `lib/rendu-scene.js` déclare chaque groupe du décor et chaque dessin de matière (repris, traduit ou écarté avec sa
  raison) ; `tests/rendu-scene.test.js` échoue s'il en manque un ;
- ville « riviera » (Monaco) : construite en Rust depuis `rues`, transmis par `components/drive-city.js` ; villes de tours,
  de pierre et de nuit : lues telles quelles dans la scène three.js ;
- nuit, fenêtres allumées et écran animé de la Sphere repris ; halo des projecteurs dessiné comme dans three.js ;
- la scène est relue quand un modèle `.glb` arrive, ou quand le circuit change.

## 4. Critères de réussite, écrits avant le code

Protocole : `next start` port 3110, Monaco, même pilote automatique, ordre alterné three / Rust / three / Rust, un Chrome
neuf par passage, GPU Intel UHD du poste. Les comparaisons comptent, pas les absolus (PC partagé).

### Fluidité

| # | Mesure | Réussi si |
|---|---|---|
| F1 | temps GPU par image (minuteries GPU des deux côtés), médiane | Rust ≤ 1,15 × three.js |
| F2 | durée d'image p95 et p99, images > 33 ms | Rust ≤ 1,10 × three.js, pas plus d'images longues |
| F3 | temps CPU du dessin par image | Rust ≤ 0,5 × three.js |
| F4 | appels de dessin par image, ombres comprises | Rust ≤ three.js |
| F5 | poids du `.wasm` en gzip | ≤ 1 Mo avec repli WebGL2, ≤ 350 Ko en WebGPU seul |
| F6 | attente entre « Conduire » et une image stable | Rust ≤ three.js + 1 s |
| F7 | mémoire GPU allouée par le rendu Rust | ≤ 200 Mo à 1440 px |

### Réalisme

« Trop lisse » est mesuré par `engine/scripts/detail-image.mjs` : écart type de la luminance par bloc de 16 px, et part
des blocs presque unis (écart type < 3), dans les mêmes zones d'images cadrées pareil. Repères relevés avant le code :

| | médiane façade | médiane sol | blocs lisses au sol |
|---|---|---|---|
| Photos de Monaco (Commons, CC0) | 37 à 49 | 6 à 13 | 0 à 5 % |
| Jeu actuel (three.js) | 15 à 31 | 3,4 à 4,1 | 21 à 31 % |
| Jeu actuel, mur des stands | 1,9 | | 73 % |

| # | Mesure | Réussi si |
|---|---|---|
| R1 | détail du sol (médiane) | dans la fourchette des photos (≥ 6) |
| R2 | blocs lisses au sol et sur les murs | ≤ 10 % |
| R3 | détail des façades (médiane) | ≥ 1,3 × three.js au même endroit |
| R4 | captures côte à côte, 5 lieux, 1440 et 375 px | jugées par Dylan, aucun défaut grossier |

Limite : du bruit ferait aussi monter R1 à R3. Ces chiffres sont nécessaires, pas suffisants.

**Verdict « continuer »** si F1 à F5 et R1 à R3 passent. Un critère raté est dit tel quel dans la section 5.

## 5. Résultats (2026-12-19)

Mesures : `design/2026-12-16/nuit/rendu/mesures-1440.json` (brut), `synthese-1440.txt`, `detail.txt`. Poste : Intel UHD,
Chrome sans écran, 1440 × 900, Monaco, `next start` sur le port 3110, 4 tours alternés three / Rust, deux trajets de 12 s
(ville à partir de 420 m, port à partir de 2 050 m).

Deux écarts au protocole écrit plus haut : la voiture suit un trajet imposé à 45 m/s (identique des deux côtés) au lieu
du pilote automatique, et le même Chrome sert à tous les passages, avec une page neuve à chaque fois. Le premier
passage de chaque moteur est donc « à froid », les suivants « à chaud » (programmes de la carte graphique en cache).

| # | Critère | three.js | Rust (WebGPU) | Rapport | Verdict |
|---|---|---|---|---|---|
| F1 | carte graphique par image, médiane | 14,7 ms ville, 17,1 ms port | 15,8 ms, 16,2 ms | 1,08 et 0,95 | tenu |
| F2 | image p95 | 33,3 et 34,2 ms | 33,4 et 33,3 ms | 1,00 et 0,97 | tenu |
| F2 | image p99 | 35,2 et 50,4 ms | 33,8 et 33,9 ms | 0,96 et 0,67 | tenu |
| F2 | images de plus de 33 ms (par tour) | ville 25, 26, 98, 31 ; port 136, 30, 122, 54 | ville 39, 44, 43, 61 ; port 32, 65, 25, 24 | | **manqué en ville** (3 tours sur 4), tenu au port |
| F3 | processeur par image, médiane | 10,3 et 11,6 ms | 1,8 et 2,1 ms | 0,17 et 0,18 | tenu |
| F4 | appels de dessin, ombres comprises | 244 et 248 | 189 et 185 | 0,77 et 0,75 | tenu |
| F5 | `.wasm` gzip | | 976 687 o avec repli, 128 162 o WebGPU seul (pesé le 17) | | tenu, de justesse avec le repli |
| F6 | attente après « Conduire », à chaud | 1,8 s | 2,1 s | + 0,25 s | tenu |
| F6 | attente à froid (première visite) | 4,1 s | 26 s (un seul relevé ; 12 à 16 s sur d'autres passages) | | **manqué** |
| F7 | mémoire GPU comptée par le moteur | | 352 à 369 Mo à 1440 px, 114 Mo avec les tailles « tactile » | | **manqué** à 1440 px |
| R1 | détail du sol, médiane | 4,3 à 5,5 | 5,2 à 8,2 | | tenu au port (8,2 et 7,9), limite ailleurs (5,2 à 6,3) |
| R2 | blocs lisses | sol 0 à 5 %, mur des stands 64 % | sol 0 à 5 %, mur des stands 25 % | | tenu au sol, **manqué** sur le mur des stands |
| R3 | détail des façades | 17 à 25 | 12 à 26 | 0,72 à 1,10 | **manqué** (il fallait 1,3) |
| R4 | captures côte à côte | | | | à juger par Dylan (`img/cote-a-cote-*.png`) |

Lecture :

- La durée d'image est calée sur l'écran (16,7 ou 33,3 ms) : les deux moteurs oscillent entre 50 et 55 images par
  seconde sur ce poste, et l'écart entre tours d'un même moteur (18 à 31 ms de moyenne côté three.js) dépasse l'écart
  entre moteurs. Aucun des deux n'est plus fluide que l'autre de façon mesurable ici.
- Le gain net est le temps de processeur : 2 ms au lieu de 10 à 12. Il vient surtout de la mise en lots faite une fois
  pour toutes (le moteur ne reparcourt pas la scène à chaque image), moins du langage.
- Le rendu Rust dessine plus (matières en relief, occlusion, fenêtres en creux, anticrénelage 4×) pour le même temps de
  carte graphique.
- La mesure de détail ne confirme pas l'avantage sur les façades : three.js y obtient autant de contraste local avec
  ses fenêtres noires sur mur uni. Cette mesure compte le contraste, pas la justesse des matières ; elle est
  nécessaire, pas suffisante. L'asphalte a été repris après un premier relevé où il était plus lisse que celui de
  three.js (3,5 contre 5,3).
- La règle écrite avant le code (« continuer si F1 à F5 et R1 à R3 sont tenus ») n'est **pas** remplie : F2 en partie,
  R2 et R3 manqués.

Repli WebGL2 de wgpu : il dessine (vu une fois, sur le circuit fictif), mais il a mis 58 s à s'ouvrir en figeant la
page, et il pèse environ 845 Ko du binaire à lui seul. Il n'a pas été mesuré sur Monaco.

Réserves sur les mesures : elles ont été prises avec le binaire non optimisé (avant `wasm-opt`) et avant la reprise du
grain de l'asphalte ; la mémoire GPU est le compte tenu par le moteur, pas une mesure du navigateur.


## 6. Reprise du 2026-12-24 (chantier `rendu-design`)

Détail, captures et chiffres : `design/2026-12-24/rendu-design/RAPPORT.md`.

- **F7, mémoire** : moins de 200 Mo à 1440 px sur les quatre circuits mesurés (402 à 408 avant). Critère tenu.
- **F6, attente à froid** : les programmes de la carte graphique sont préparés ensemble, à côté de la page. À froid, Rust attend moins que
  three.js (5,4 et 6,8 s contre 8,9 et 9,5 s) : tenu. À chaud, 1,0 à 2,4 s de plus que three.js pour 1 s permise : **manqué**.
- **F1 et F2, fluidité** : en ville, carte graphique 1,24 fois three.js et davantage d'images lentes : **manqués**. Au port, carte
  graphique à égalité, F2 manqué sur les images les plus lentes. Le chantier n'a pas changé ce coût (ancienne version mesurée à la suite).
- **F5, poids** : WebGPU seul, sans repli WebGL2.
- Carte `couverture.wgsl` : ce qui couvre un point est le plus bas de ses voisins, pour que le ras d'un mur ne passe plus pour un abri.
- Variantes temporaires `&essai=` : `lib/rendu-essais.js`, à retirer après le choix de Dylan.
