# Doc design — SpeedTrack Paddock

Direction retenue par Dylan le 2026-11-23 : **« Retransmission »**. Modifications à venir (à préciser par Dylan). Les pistes « Pneu » et « Livrée » sont gardées en référence dans `design/directions-v2.html`.

## Contrainte transverse

`~/.claude/studio/ANTI_IA.md` : pas d'Inter/Roboto/Poppins, pas de dégradé violet-bleu, pas de hero centré + 3 cartes, pas de faux contenu (`[À FOURNIR]`), une signature par projet, retirer au moins un effet superflu. Différencier de SpeedTrack (fond `#131313`, accent `#e10600`, Schibsted Grotesk, trajectoire).

## Concept

L'écran se lit comme l'habillage d'une retransmission TV : le tour de chrono. Une ligne par pilote, dans l'ordre d'arrivée, avec une barre qui raconte sa stratégie de pneus.

## Signature

- **Case de position inclinée** (blanc, clip-path) et **bandeau « lower third »** blanc incliné pour le nom du Grand Prix.
- **Barre de pneus** : un segment par relais, couleur du pneu, lettre S/M/H, encoche blanche à chaque arrêt aux stands.
- Violet réservé au **meilleur tour** de la course.

## Typographie

Saira Condensed (titres, chiffres, italique synthétique, 500/700/800) + Saira Semi Condensed (texte, 400/500/600), via `next/font`. Saira n’a **pas de chiffres tabulaires** (ni Condensed ni Semi Condensed) : la classe `tabular-nums`, encore posée sur les colonnes de temps, est sans effet. Les valeurs qui défilent (tableau de bord de conduite, chrono du replay) posent chaque chiffre dans une case de 0,49 em (`lib/digit-slots.js`, composant `Digits`) ; le temps en cours garde la largeur de « 8:88.888 ». Sous 480 px, « Tour N » passe au-dessus du temps et les panneaux se resserrent pour laisser la place aux boutons du cadre.

## Couleurs (jetons dans `app/globals.css`)

| Jeton | Valeur | Rôle |
|---|---|---|
| `bg` | `#0c0f14` | fond |
| `panel` | `#141922` | lignes et panneaux |
| `track` | `#06080b` | rail de la barre de pneus |
| `line` | `#262f3d` | filets du graphique |
| `ink` | `#eef1f5` | texte |
| `mute` | `#9aa5b5` | texte secondaire (contraste > 7:1 sur `panel`) |
| `fastest` | `#b138dd` | meilleur tour |
| `tyre-*` | rouge `#da291c`, jaune `#ffd100`, blanc `#f2f2f2`, vert `#43b02a`, bleu `#0067ad` | code couleur des pneus F1 |

La couleur d'écurie vient des données OpenF1 (repère à gauche de chaque ligne), jamais en texte (contraste non garanti).

## Mise en page

Deux colonnes au-dessus de 1000 px (tour de chrono, duel de rythme collant), une colonne en dessous. Sous 721 px la tour garde position, code, barre et écart ; le nom et les arrêts disparaissent. Calendrier en bandeau défilant en haut de la fiche.

**Légendes (2026-11-23, retour de Dylan)** : chaque bloc a la sienne, jamais mélangées. Sous « Course et stratégie » : pneus Tendre / Medium / Dur, encoche blanche = arrêt aux stands, DNF = abandon, DSQ = disqualifié (`TowerLegend`). Sous le graphique du duel : une ligne par pilote comparé (tiretée si même écurie) et le point violet du meilleur tour quand il est sur le graphique (`DuelLegend`).

**Tracé du circuit (2026-11-23)** : panneau `bg-panel` aligné sur la colonne du duel, au-dessus de lui, au niveau des faits météo. Trait blanc (`ink`) sur un halo `line`, numéros de virage en `mute` (Saira Condensed, environ 13 px à l'écran quelle que soit la forme du circuit). Pas de couleur d'accent : rouge = pneu tendre et violet = meilleur tour dans cette DA.

**Secteurs (2026-11-23)** : trois pastilles blanches inclinées « S1 S2 S3 » (même inclinaison que la case de position), posées sur le tracé, et un trait perpendiculaire à la ligne de départ et à chaque fin de secteur. Sous le tracé, trois cellules `track` avec le temps de chaque secteur du meilleur tour (chiffres en `tabular-nums`). Aucune couleur : les couleurs des pneus et le violet du meilleur tour restent réservés à leur sens.

## À renseigner

Modifications demandées par Dylan, références « très F1 » éventuelles, audit anti-IA (retirer un élément décoratif avant livraison).

## Garage 3D (2026-11-23, mis à jour 2026-11-24)

Page `/garage` : une monoplace de F1 en 3D, aux couleurs de l'écurie. Même langage que le reste : bandeau blanc incliné « GARAGE », panneau `panel`, liste d'écuries façon tour de chronométrage (liseré de la couleur d'écurie à gauche, nom en Saira Condensed). Le viewport est sur `track` (comme la carte du circuit) ; le sol reprend la carte : asphalte `panel`, bordure `line`, trait blanc `ink`. **Signature** : le bandeau lower-third sur le viewport (nom de l'écurie en blanc incliné + codes pilotes), comme un habillage de retransmission. Retiré : ombre de contact floue, reflets, halo.

**Le modèle de voiture** est un `.glb` reconstruit par IA (`public/models/f1.glb`), **par décision explicite de Dylan** : la première version en formes simples (`lib/car-model.js`) « ne ressemblait à rien par rapport aux F1 » (2026-11-24). C'est donc une exception justifiée à la règle « pas d'illustrations IA génériques » de `ANTI_IA.md`, avec ces garde-fous :
- **Aucune illustration IA n'est affichée** : l'image générée (FLUX.1-schnell, Apache 2.0) ne sert que d'entrée à la reconstruction (TRELLIS, MIT) ; seul le modèle 3D est montré, et il est annoncé comme généré par IA sous la visionneuse.
- **Modèle neutre à l'origine** : image de F1 générique, sans logo (les logos sont posés par-dessus, voir « Logos et inscriptions ») ; les livrées sont approchées en 4 zones par écurie (`lib/liveries.js` : carrosserie, ailerons, liserés, arête du capot) et appliquées par un shader sur la carrosserie seulement (pneus, carbone et bandes de gomme jaunes inchangés). Le liseré de la liste et le bandeau gardent la couleur OpenF1.
- **Pas de rendu « 3D glossy »** : matière mate (`roughness 0.7`, `metalness 0`), pas de carte d'environnement, pas de halo. Le sol et le bandeau gardent la DA « Retransmission ».
- **Proportions corrigées au chargement (2026-11-25)** : 2 m de large, 3,6 m d’empattement ; bords de livrée nets, faux emblème et faux numéro recouverts.
- **Limites assumées** : surfaces cabossées, arrière déchiqueté, voiture un peu haute, dessus de l’aileron arrière sans inscription. Hunyuan3D-2 (meilleure qualité vue) écarté : sa licence exclut l'UE. Détails et paramètres de génération dans `docs/DECISIONS.md`.

La voiture en formes simples (`lib/car-model.js`) reste **en repli** si le `.glb` ne charge pas (la légende le dit alors). Caméras dans `lib/car-camera.js`, scène dans `components/use-car-scene.js`.

**Voiture en code, à comparer (2026-11-25)** : `/garage?voiture=code` affiche une monoplace entièrement construite en code (surfaces lisses, livrée en quatre zones nettes, matières satinées, logos). **Dylan garde la forme du modèle IA sur `/garage`** (« garde la forme des formule 1 dans garage », 2026-11-25) ; la voiture en code reste à son adresse.

**Logos et inscriptions (2026-11-25, demande de Dylan)**, sur les deux voitures : une grande inscription sur les pontons (répétée sur le volet arrière de la voiture en code seulement), une plus petite sur le capot (répétée sur les dérives), le numéro du premier pilote sur le nez, « Pirelli » blanc courbé en haut et en bas des flancs de pneus. Blanc ou presque noir selon le fond, couleurs d'origine seulement si elles ressortent. Lettrage de remplacement en Saira Condensed 800 italique. Marques déposées de leurs propriétaires : mention sous la visionneuse, sources dans `public/logos/SOURCES.md`. Emplacements et tailles à valider par Dylan.

**Conduite (2026-11-24)** : bouton « Conduire » dans la rangée de commandes de la visionneuse. En conduite, les angles de caméra et la rotation automatique sont désactivés, le texte d'aide remplace la légende, et la visionneuse passe à 460 px de haut sur mobile pour laisser la voiture au-dessus des boutons tactiles. Tableau de bord superposé : vitesse en grand (haut gauche), tour en cours et meilleur tour en violet (haut droit), « Hors piste » sur fond jaune. Piste sans vibreurs ni décor : asphalte, deux traits blancs et une ligne de départ, comme la carte du circuit. Détails et limites dans `docs/DECISIONS.md`.

**Conduite v2 (2026-11-24)** : liste « Circuit » sous les commandes de la visionneuse (16 px sur appareil tactile contre le zoom iOS). Tableau de bord : vitesse et rapport en grand (haut gauche), drapeaux jaunes empilés dessous (« Hors piste », « Tour supprimé »), bouton « Quitter » en dessous sur tactile ; chrono du tour, écart au meilleur, trois secteurs, dernier et meilleur tour en haut à droite (chrono barré si le tour est supprimé) ; cinq feux de départ au centre pendant le départ. Aucune couleur nouvelle : violet `fastest` pour le meilleur, jaune `tyre-medium` pour les drapeaux, rouge `tyre-soft` pour les feux. Détails dans `docs/DECISIONS.md`.

**Conduite v3 (2026-11-24)** : panneau « Conduite » (fond `panel`) sous les boutons de caméra : listes Circuit et Aides à la conduite (étiquettes en petites capitales grises), bouton Conduire en Saira gras, phrase d'explication du niveau d'aides sous les listes. Aucune couleur nouvelle.

**Conduite v4 (2026-11-24)** : décor de piste 3D : vibreurs rouge `tyre-soft` et blanc `ink`, gravier gris brun `#4f4a42`, mur de pneus clair `#c9ced6` et sombre `#2a3240`, herbe vert très sombre `#10231a` (remplace le noir bleuté). Matériaux de scène, hors jetons d'interface ; à valider par Dylan. Nouveaux drapeaux jaunes « Gravier », « Vibreur » et « Contre le mur : remise en piste ».

**Conduite v5 (2026-11-24)** : bouton « Plein écran » (panneau Conduite ; bouton-icône en haut au centre du cadre pendant la conduite ou en plein écran ; touche F). Décor de scène : tribunes avec public en points de couleur (rouge `tyre-soft`, blanc `ink`, jaune `tyre-medium`, gris `mute`, bleu et orange), toits acier `#1b2230`, bâtiment des stands `#3d4859`, portique à lampes grises, panneaux de freinage rouge et blanc, arbres vert sombre. Matériaux de scène, hors jetons d'interface ; à valider par Dylan.

**Conduite : son et roues (2026-11-25)** : bouton « Son du moteur » dans le panneau Conduite (inversé quand il est actif, comme « Plein écran ») ; dans le cadre, bouton-icône haut-parleur (barré quand coupé) sous le bouton plein écran. Roues construites en code : pneu sombre au profil arrondi, bande jaune `#c9a417`, marquages gris (`--color-mute`) en deux groupes sur le flanc, trois repères en travers de la bande de roulement, jante gris foncé à cinq branches. Allure à valider par Dylan.

**Conduite : décor réaliste en 3D (2026-11-25, demande de Dylan : « plus réaliste, pas en 2.5D »)**. Remplace les couleurs de décor des v4 et v5. La scène de conduite quitte la palette de l’interface pour des couleurs et matières naturelles (asphalte gris, herbe, gravier, béton) dessinées en code ; l’habillage (tableau de bord, bandeau) ne change pas. Matières mates, pas de carte d’environnement ni de halo. Trois ambiances, **à choisir par Dylan** (`lib/ambiance.js`) : `jour` « Après-midi clair » (affichée par défaut, proposition de Claude), `soir` « Fin de journée » (soleil bas, ombres longues), `couvert` « Ciel couvert » (lumière diffuse, brume proche). Une ombre de contact discrète pose la voiture au sol en conduite (le showroom reste sans). Aucun nom de sponsor ni logo dans le décor ; bandeaux de garages aux teintes d’écuries.

**Garage sur téléphone (2026-11-25, choix de Dylan)**, sous 1001 px : titre lower-third sur une ligne (téléphone), voiture, **bande d’écuries à glisser** (liseré de couleur, écurie choisie inversée en blanc), caméras sur une rangée qui glisse, « Conduire » pleine largeur, « Réglages de conduite » repliés avec résumé. En conduite sur téléphone : plein écran, sans le bandeau d’écurie, boutons tactiles en bas. Cibles d’au moins 44 px au doigt. Variante Tailwind `compact:` (téléphone) dans `app/globals.css`.

**Course et stands (2026-11-27)**, même habillage « Retransmission » : sous le compteur, le train monté (carré de la couleur de la gomme avec sa lettre, comme les barres des résultats), usure en pourcentage avec une jauge et âge en tours ; « Pneus usés » en jaune `tyre-medium`, « Limiteur 80 » inversé (`ink`). Dans la voie, panneau à droite sous le chrono (au centre sous les panneaux du haut en dessous de 640 px) : distance au box puis compte à rebours, trois boutons de gomme (72 × 50 px). Arrivée : panneau `panel`, titre Saira italique, trois lignes de résultats, barre des relais. En 3D : muret béton à liseré rouge, voie en asphalte à lignes blanches et jaunes, panneaux « STANDS » et « 80 », potence à feu rouge puis vert, quatre mécaniciens en formes simples. Aspect à valider par Dylan.

**Trajectoire et son (2026-11-27)** : troisième bouton-icône du cadre (deux chevrons, violets `fastest` quand la trajectoire est affichée) ; en colonne sous 640 px, en ligne au-dessus. Sur l’asphalte, **petites flèches** (chevrons de 3 m sur 1,5 m, tous les 7 m) qui partent de la voiture, violet `fastest` ; couleur, taille et espacement à valider par Dylan. Son : version 2 par défaut, `?son=1` pour comparer. Fiche course sans données : titre « Course indisponible », explication, bouton « Réessayer ».

**Choix des pneus (2026-11-27, révisé le 2026-11-29)** : le panneau des pneus affiche le train prévu (« arrêt : H ») et n'est un bouton actif que dans la voie des stands, où il montre « ▾ ». Le panneau de choix (trois gommes, couleur et lettre) apparaît à l'entrée de la voie et rappelle « Touches H, M, S · frein : ↓ ou Espace » (masqué au tactile) : S choisit les tendres dans la voie, et freine partout ailleurs. Il apparaît 1,5 s après une lettre au clavier, pour confirmer. Aucune animation (action au clavier).

**Paddock et personnages (retour de Dylan, 2026-11-27) : direction A choisie par Dylan.** Les directions B et C sont écartées.
- **A, garage vivant**, tout en code : garages ouverts avec intérieur aux couleurs de l'écurie, écrans, trains sous couvertures, bras suspendus au-dessus du box, poste de commandement au muret ; une vingtaine de mécaniciens articulés et casqués aux postes d'un vrai arrêt (trois par roue, crics, côtés), gestes animés. Rien à télécharger ; silhouettes qui restent simples. **Construit, à valider par Dylan** : les deux garages du joueur, 19 mécaniciens, le bras et son feu (détails dans DECISIONS). **Reste** : poste de commandement au muret, vie des garages voisins. La potence et les quatre mécaniciens décrits ci-dessus sont remplacés.
- **B, personnages animés libres** (packs CC0 de Quaternius, Kenney ou KayKit), combinaisons et casques adaptés, garages en code. Mouvements plus souples ; téléchargement à autoriser, style de jeu vidéo, gestes d'arrêt à adapter, plus lourd sur téléphone, formats et licence à vérifier pack par pack.
- **C, habillage graphique** : aplats aux couleurs des écuries, signalétique de la DA « Retransmission », silhouettes unies. Léger et lisible, mais s'éloigne du « plus réaliste » demandé le 2026-11-25.

## Décor par circuit (2026-11-28)

Direction de Dylan : un décor par circuit, dessiné en code, villes d'abord. Idée forte : **chaque circuit a son cadre**, et le cadre décide de tout (sol, murs, constructions, arbres). Table dans `lib/circuit-setting.js`.

**Monaco (première tranche, à valider par Dylan)** : rue de la Riviera. Façades d'enduit ocre, jaune pâle, saumon, crème, terre cuite ; fenêtres à volets et appui de pierre ; rez-de-chaussée voûté ; toits de tuiles ou en terrasse ; sol de dalles claires ; glissière continue rouge et blanc (1,15 m) au ras de la piste ; pas d'arbre. Les immeubles du fond sont plus hauts, plus clairs et plus neutres. Palette tirée de la mémoire de Claude, **pas de photos de référence** : `[À FOURNIR]`. Signature : volets et glissière rouge et blanc. Aucune animation. Élément décoratif retiré : les cheminées. Audit anti-IA signal par signal, `break-ui` et Impeccable : pas encore faits.

**Monaco, choix de Dylan (2026-12-01)** : yachts à moteur profilés ; au-delà des immeubles, la mer au sud et une ville en gradins (pâtés simples, enduits de la palette) ; immeubles sur la voûte du tunnel ; intérieur du tunnel assombri (lumière d'ambiance à 45 %). Fontaine de la place du Casino (pierre `#cfc3a6`, eau `#3f8c9a`). Voitures garées : coupés en sept teintes sobres et claires (argent, blanc, bleu acier, bordeaux, vert olive, gris, sable), vitres bleu-gris, sans marque. Teintes de choix de Claude, photos `[À FOURNIR]`.

**Monaco, références réelles (2026-12-01)** : sources et licences dans DECISIONS (Wikidata CC0, photos Commons lues seulement). Appliqué : **Café de Paris** crème `#ece0c2`, toits de cuivre patiné `#5f7a70`, stores écrus `#e6dfcc`, lambrequin vert sombre `#2e5444` (fin de l'auvent rouge et blanc) ; **Casino** à deux tours qui encadrent l'entrée ; **Fairmont** à l'extérieur de l'épingle, 7 étages, balcons filants blancs. Choix de Dylan (2026-12-01) : tunnel en **galerie** (plafond plat, piliers côté mer, paroi carrelée `#b9a283`), **glissières rouge et blanc gardées** (signature, contre les photos qui les montrent grises). **Place du Casino** : jardin rond (pelouse, couronnes de fleurs jaune `#d2b640` et mauve `#8a5f9e`, palmiers), parvis à voitures, Casino tourné vers le virage ; **Hôtel de Paris** en face, crème `#e6dabd`, balcons blancs, toit et dômes d'ardoise `#4b5058`, stores blancs. Teintes relevées à l'œil sur photos ou choisies par Claude (fleurs).
