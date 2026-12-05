// Son du moteur, version 3 (essai) : deux boucles tirées d'un vrai enregistrement, jouées à la place des boucles
// synthétisées de lib/engine-loop.js. Module pur, testé avec `node --test`.
//
// Source : « 6-cyl-V-6-FormulaRaceCar-comeToStart-Burnout-Start-and Climb-056.wav », Ears68, Freesound n° 185152, licence
// CC0 (usage commercial permis, aucune attribution obligatoire). C'est une monoplace V6 de course de côte (Canberra,
// 2013), pas une F1, enregistrée au bord de la piste. Les deux boucles sont des passages stables de ce fichier :
// le ralenti (≈ 78,6 Hz de fondamentale, 12,7 à 15,9 s) et le burnout (≈ 175,5 Hz, 4,44 à 5,40 s), raccordés par un
// fondu et mis au niveau des boucles synthétisées (outils : voir docs/DECISIONS.md).

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

// `rpm` : régime du jeu auquel la boucle sonne à sa hauteur d'origine (choix de réglage, pas une mesure : seul le
// rapport entre les deux, 175,5 / 78,6 = 2,23, vient de l'enregistrement).
export const REAL_LOOPS = [
  { url: '/sound/v6-ralenti.wav', rpm: 5000 },
  { url: '/sound/v6-burnout.wav', rpm: 11160 },
]

// Au-delà de ce rapport, une boucle ralentie ou accélérée sonne faux (timbre déplacé) : on passe à l'autre.
export const REAL_RATE = { min: 0.7, max: 1.7 }

// Plage de régime où les deux boucles se partagent le son : de la plus basse que la boucle haute accepte à la plus
// haute que la boucle basse accepte.
export const REAL_BLEND = [REAL_LOOPS[1].rpm * REAL_RATE.min, REAL_LOOPS[0].rpm * REAL_RATE.max]

// Hauteur d'ensemble, réglable à l'oreille par l'adresse (?son=3&ton=1.5) : 1 = hauteur d'origine de
// l'enregistrement, plus haut = plus aigu. Borné pour ne pas produire n'importe quoi.
export const REAL_PITCH = { min: 0.5, max: 3, default: 1 }
export function pickPitch(search) {
  const wanted = Number(new URLSearchParams(search ?? '').get('ton'))
  return Number.isFinite(wanted) && wanted > 0 ? clamp(wanted, REAL_PITCH.min, REAL_PITCH.max) : REAL_PITCH.default
}

// Vitesse de lecture de la boucle de référence `ref` (tr/min) au régime `rpm`.
export const realRate = (rpm, ref, pitch = REAL_PITCH.default) => pitch * clamp(rpm / ref, REAL_RATE.min, REAL_RATE.max)

// Part de chaque boucle au régime `rpm` (somme 1) : fondu sur une échelle de hauteurs entre REAL_BLEND.
export function realWeights(rpm) {
  const [from, to] = REAL_BLEND
  const share = clamp(Math.log(Math.max(rpm, 1) / from) / Math.log(to / from), 0, 1)
  return [1 - share, share]
}
