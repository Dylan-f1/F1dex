# Monza : références réelles et écarts avec le jeu

Recherche du 2026-12-15, format court (vague 2). Faits avec source ; estimations marquées. Aucune direction artistique
tranchée ici. Planches pour l'œil (ignorées par git) : `design/2026-12-14/references/onboard/monza-2025/`
(une image toutes les 4 s, t 2 à 90) et `design/2026-12-14/references/outils/ob-monza.png`.

## Sources

- Onboard pole 2025 (Verstappen, 1:18.792), chaîne officielle F1 : https://www.youtube.com/watch?v=wgZdpFRpZCs
  (regardée seulement). Timecodes en secondes vidéo ; chrono incrusté = temps vidéo − 4,8 s environ.
- Wikimedia Commons, catégorie « Autodromo Nazionale Monza » : 52 fichiers directs (CC BY-SA surtout, 4 dans le
  domaine public). Sous-catégories : « Curva parabolica (Autodromo Nazionale Monza) », « Variante Ascari »,
  « Autodromo Nazionale Monza circuit maps ». À noter : « Autodromo Nazionale di Monza, first chicane - Flickr -
  crash71100.jpg », même auteur CC0 que les photos de Monaco (licence à confirmer sur la page du fichier).
- OpenStreetMap (API 0.6, boîte 9.275,45.610,9.298,45.635), lu le 2026-12-15, pour mesurer seulement.
- Fichier du jeu : `lib/circuits/monza.js` (cadre `forest`, hors `live`, aucun repère).

## Ce que montre l'onboard (relevé à 4 s près)

- **Grands arbres feuillus** en rideau continu derrière les clôtures, sur presque tout le tour (t 18–22, t 50–58,
  t 66–70) ; dans les Lesmo et le Serraglio, la piste passe **à l'ombre des arbres** (t 50–58, image très sombre).
- **Double rail de glissière** métallique (deux lisses superposées) le long des bois (t 50–58, t 74).
- Vibreurs **vert, blanc et rouge** aux chicanes (t 26, t 42, t 62).
- Dégagements d'asphalte peints **vert** (t 70–78) et **bleu clair** (t 82) ; bande peinte bleue en sortie de piste
  au départ (t 2).
- **Tribunes** pleines au départ et à la première chicane, foule en rouge (t 2, t 18, t 34) ; bâtiment des stands
  long et bas à gauche au départ (t 82–90).
- Lumière : soleil bas et chaud, ciel bleu dégagé, ombres portées longues des arbres sur la piste (t 46–58).
- Lignes droites très longues : le décor défile de part et d'autre sans rupture (t 6–14, t 82–90).

## Mesures (OSM, faits)

- Bâtiment des stands (« Palazzina Box ») : environ 230 m de long, 25 m de large en moyenne.
- Tribunes nommées : Laterale Destra 220 × 25 m ; Prima Variante Esterna 148 × 26 m ; Vedano 145 × 15 m ;
  Parabolica 83 × 14 m ; Centrale 71 × 22 m.
- 75 ha de bois ou forêt balisés dans la boîte (le parc de Monza est plus grand que la boîte ; balisage partiel,
  estimation).
- Le relief du jeu va de 0 à 12,4 m sur le tour (`lib/relief-data.js`, OpenF1) : cohérent avec un terrain presque plat.

## Le jeu aujourd'hui (d'après le code, aucune capture disponible)

Cadre `forest` (« forêt, collines boisées »), mais hors `live` : décor d'avant (herbe et pins). Aucun repère.

## Écarts probables, par impact (à confirmer par capture)

1. **Essence des arbres** : de grands feuillus serrés (parc), pas des pins ; et **plats**, sans colline : le cadre
   `forest` dit « collines boisées », ce qui ne colle pas à Monza.
2. **L'ombre sous les arbres** dans les Lesmo et le Serraglio : le contraste soleil/ombre fait le lieu ; absent.
3. **Double glissière** le long des bois au lieu de murs ou de rien.
4. **Vibreurs tricolores** aux chicanes et dégagements peints vert et bleu.
5. **Tribunes et stands** au départ (Palazzina Box 230 m) : absents.
