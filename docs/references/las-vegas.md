# Las Vegas (Strip) : références réelles et écarts avec le jeu

Recherche du 2026-12-14, format court (vague 1). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/las-vegas-2025/` et
`design/2026-12-14/references/outils/ob-las-vegas.png`.

## Sources

- Onboard pole 2025 (Norris, 1:47.934), chaîne officielle F1 : https://www.youtube.com/watch?v=wtXxkGvrokA
  (regardée seulement ; une publicité non passable a d'abord été capturée par erreur, écartée). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 2 s.
- Wikimedia Commons, catégorie « Las Vegas Strip Circuit » : **un seul fichier** (carte 2024) ; photos à chercher
  ailleurs (catégories du Strip, de la Sphere).
- Fichier du jeu : `lib/circuits/las-vegas.js` (profil de ville, Sphere, hors `live`).

## Ce que montre l'onboard (relevé à 4 s près)

- **Course de nuit**, éclairage artificiel très coloré : murs et bâches éclairés en **rose magenta, violet, bleu**
  (t 26–50, t 74–90).
- **Piste humide** lors de cette séance (reflets des lumières sur l'asphalte, t 38–46, t 86–94) : propre à la séance de
  2025, pas au lieu.
- Murs de béton gainés de bâches, **grillage continu** au-dessus, des deux côtés.
- Longue ligne droite très rapide bordée de lumières (t 78–94), le Strip **(identification à confirmer)**.
- La Sphere n'est **pas identifiée** sur les images à 4 s d'intervalle (à rechercher entre t 20 et t 40, s ≈ 1720–2030).

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `urban`, hors `live` ; tours crème, blanches et verre doré, 5 à 20 étages, jusqu'à 40 ; Sphere en volume nu, écran
éteint, à s 1880. **Pas de nuit.** La Sphere a été vue en capture depuis s 1600 le 2026-12-06 (capture supprimée).

## Écarts probables, par impact (à confirmer par capture)

1. **Nuit et lumières colorées** (murs éclairés, enseignes, hôtels illuminés) : le jeu est de jour.
2. **Murs de béton + grillage continu** au lieu d'une glissière de ville.
3. **Sphere éteinte** : en vrai c'est un écran allumé la nuit (contenu = image de marque : rester sur `[À FOURNIR]` ou un
   motif neutre, décision de Dylan).
4. Échelle des hôtels du Strip (souvent bien plus de 40 étages : **à vérifier** sur Wikidata avant de changer `tallest`).
5. Bâches pleine longueur.
