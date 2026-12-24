// Monaco v2 : variante d'essai du décor de Monaco, d'après la comparaison avec des onboards et des photos réelles
// (docs/references/monaco.md, 2026-12-14). Rien ne change sans le paramètre d'adresse : le Monaco validé par Dylan reste
// le défaut (tests/monaco-freeze.test.js). Module pur, testé.
//
// Adresse : `/garage?monaco=v2` active tous les écarts (variante a), sauf la glissière (choix de Dylan du 2026-12-01 :
// rouge et blanc) qui ne s'essaie qu'en la nommant. Un par un : `?monaco=grillage`, `?monaco=tours:b,tunnel`… Le
// réglage ne vaut que pour la page ouverte, rien n'est enregistré. Comme `?decor=`, il est lu une fois par
// components/drive-mode.js avant tout calcul du décor (les calculs sont gardés par piste).

export const MONACO_V2 = {
  circuit: '22',
  // Écart (numéro de docs/references/monaco.md) → variantes possibles, la première par défaut.
  gaps: {
    grillage: { gap: 1, variants: ['a', 'b'], label: 'grillage anti-débris au-dessus des glissières' },
    glissiere: { gap: 2, variants: ['a', 'b'], label: 'glissières d’acier (a : nues, b : bâches unies)', explicit: true },
    montagnes: { gap: 3, variants: ['a'], label: 'montagnes au nord (Tête de Chien, mont Agel)' },
    rocher: { gap: 3, variants: ['a'], label: 'Rocher de Monaco-Ville derrière la Piscine et la Rascasse' },
    gradins: { gap: 3, variants: ['a'], label: 'ville en gradins qui monte vers le nord' },
    tours: { gap: 4, variants: ['a', 'b'], label: 'tours de 15 à 26 étages près de la piste' },
    tunnel: { gap: 5, variants: ['a', 'b'], label: 'tunnel plus long' },
    arbres: { gap: 7, variants: ['a'], label: 'arbres de rue (pins, platanes, cyprès)' },
    protections: { gap: 8, variants: ['a'], label: 'protections jaunes et orange aux dégagements' },
    casino: { gap: 0, variants: ['a'], label: 'place du Casino sans voitures garées' },
  },
}

// Écarts actifs pour la page : nom → lettre de variante.
export const ACTIVE = new Map()

// Lit `?monaco=` (remplace le réglage précédent) ; renvoie les écarts retenus, `nom:variante`.
export function monacoTrial(search) {
  const wanted = new URLSearchParams(search).get('monaco') ?? ''
  ACTIVE.clear()
  for (const part of wanted.split(',')) {
    const [name, letter] = part.trim().toLowerCase().split(':')
    if (name === 'v2') {
      for (const [gap, spec] of Object.entries(MONACO_V2.gaps)) if (!spec.explicit && !ACTIVE.has(gap)) ACTIVE.set(gap, spec.variants[0])
      continue
    }
    const spec = MONACO_V2.gaps[name]
    if (!spec) continue
    ACTIVE.set(name, spec.variants.includes(letter) ? letter : spec.variants[0])
  }
  return [...ACTIVE].map(([name, letter]) => `${name}:${letter}`)
}

// Variante active de l'écart `name` pour cette piste ('a', 'b'…), ou null (Monaco validé, ou autre circuit).
export function v2(track, name) {
  if (!track || String(track.key) !== MONACO_V2.circuit) return null
  return ACTIVE.get(name) ?? null
}

// --- Écart 4 : tours. Le jeu a des immeubles de 4 à 9 étages au bord de la piste, 14 au plus ; près de Sainte-Dévote
// et de Mirabeau, il y a en vrai des tours de 16 à 26 étages. Les emprises ne bougent pas (rien ne se décale dans la
// ville, collisions identiques) : on monte seulement l'immeuble générique le plus proche de chaque tour.
// Positions et étages : OpenStreetMap (ODbL, extrait du 2026-12-14, MESURE SEULEMENT : la mention « © contributeurs
// OpenStreetMap » n'est pas tranchée, Dylan la refuse depuis le 2026-12-01 ; à décider avant de garder ces chiffres).
// Côté et abscisse relevés par rapport au virage le plus proche (Sainte-Dévote, épingle, Portier), à 20 à 50 m près ;
// Wikidata n'a ni ces immeubles ni leurs étages.
export const TOWERS = [
  { name: 'Le Mirabeau', s: 1108, side: 'left', out: 50, floors: 26 }, // OSM : 26 niveaux, 81 m
  { name: 'Ermanno Palace', s: 155, side: 'left', out: 25, floors: 18 }, // OSM : 18 niveaux
  { name: 'Le Panorama', s: 170, side: 'left', out: 55, floors: 16 }, // OSM : 16 niveaux
]
// Variante b, en plus : la ville du haut (de la ligne de départ à Portier, Monte-Carlo) gagne des étages en retrait de
// la rue (rangées 1 et 2), de 12 à 20 : « tours résidentielles des années 1960–80, 12 à 26 étages » (photos Commons,
// onboard). Estimation de Claude, aucune mesure.
export const TALLER = { from: 0, to: 1400, floors: [12, 20] }
const TOWER_REACH = 45 // m autour du point visé

export function raiseTowers(track, city, { variant, indexAt, offsetPoint }) {
  const raised = city.map((building) => ({ ...building }))
  const generic = (building) => !building.landmark && building.side !== 'shore'
  const taken = new Set()
  for (const tower of TOWERS) {
    const spot = offsetPoint(track, indexAt(track, tower.s), (tower.side === 'right' ? 1 : -1) * tower.out)
    let best = null
    for (const building of raised) {
      if (!generic(building) || building.side !== tower.side || taken.has(building)) continue
      const distance = Math.hypot(building.x - spot.x, building.z - spot.z)
      if (distance > TOWER_REACH) continue
      // Le plus proche, à emprise égale ; une emprise plus grande compte comme 10 m plus près pour 100 m².
      const score = distance - (building.length * building.depth) / 10
      if (!best || score < best.score) best = { building, score }
    }
    if (!best) continue
    taken.add(best.building)
    best.building.floors = tower.floors
    best.building.tower = tower.name
  }
  if (variant === 'b') {
    for (const building of raised) {
      if (!generic(building) || building.tower || building.row < 1) continue
      const s = nearestS(track, building)
      if (s < TALLER.from || s > TALLER.to) continue
      const [low, high] = TALLER.floors
      building.floors = Math.max(building.floors, low + (building.seed % (high - low + 1)))
    }
  }
  return raised
}

// Abscisse du point de piste le plus proche de (x, z) (recherche simple : appelé une fois par immeuble).
function nearestS(track, { x, z }) {
  let best = Infinity
  let s = 0
  for (let i = 0; i < track.points.length; i += 4) {
    const point = track.points[i]
    const distance = (point.x - x) ** 2 + (point.z - z) ** 2
    if (distance < best) {
      best = distance
      s = track.cumulative[i]
    }
  }
  return s
}

// --- Écart 5 : tunnel. Le jeu le fait de 1 440 à 1 660 m (220 m). OpenStreetMap (way 4230891, mesure) donne 355 m au
// tronçon du boulevard Louis-II en tunnel, l'onboard 2025 environ 5,5 s dedans. Mais le tracé MultiViewer ne laisse
// que 332 m entre le sommet de Portier (1 380 m, rayon 17 m) et la Nouvelle Chicane (1 712 m) : 355 m ne tiennent pas.
// a : le plus long qui tienne, de la sortie de Portier (le rayon repasse au-dessus de 200 m vers 1 410 m) à 22 m de la
// chicane, 280 m ; b : 250 m, l'ordre de grandeur noté le 2026-11-29. Bornes : jugement de Claude.
// L'hôtel posé sur le tunnel ne bouge pas (il reste au milieu de l'ancien tunnel, dans le nouveau).
export const TUNNEL_V2 = { a: { from: 1410, to: 1690 }, b: { from: 1425, to: 1675 } }

// Avec le tunnel allongé : (emprise) => touche-t-elle le tunnel ? La ville est tirée autour de l'ancien tunnel (sinon
// tout se décale, Casino compris), puis on retire ce que touche le nouveau. null sans l'essai.
export function tunnelTrims(track, { getTunnel }) {
  if (!v2(track, 'tunnel')) return null
  const tunnel = getTunnel(track)
  if (!tunnel) return null
  return (rect) => {
    const c = Math.cos(rect.rotation)
    const s = Math.sin(rect.rotation)
    for (let a = -1; a <= 1; a += 0.5) {
      for (let b = -1; b <= 1; b += 0.5) {
        if (tunnel.covers(rect.x + (a * rect.length * c + b * rect.depth * s) / 2, rect.z + (-a * rect.length * s + b * rect.depth * c) / 2)) return true
      }
    }
    return false
  }
}
