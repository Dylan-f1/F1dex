// Repères de Monaco, posés à la main le long de la piste : le Casino, le Café de Paris, les jardins, le Fairmont.
// Chacun est accroché à une abscisse `s` et à un côté de la piste (comme les pontons du port), pas à des coordonnées de
// carte : le recalage d'une carte sur le tracé MultiViewer a 20 à 25 m d'écart, trop pour y poser un bâtiment.
// Sources (voir docs/DECISIONS.md, 2026-12-01, « références ») : côtés du Casino et du Café de Paris confirmés par les
// coordonnées Wikidata (CC0) ; Fairmont du côté extérieur de l'épingle, au-dessus du tunnel, d'après des photos
// (Wikimedia Commons) et Wikipédia ; 7 étages d'après Wikidata. Tailles du Casino et des jardins : relevées à
// l'origine sur OpenStreetMap, ordre de grandeur seulement. Silhouettes et couleurs : jugement de Claude d'après photos.
// Module pur, testé avec `node --test`. Monaco, et en essai Las Vegas et Singapour (`LANDMARKS_BY_CIRCUIT`) ; ailleurs, ou
// hors LIVE, `getLandmarks` renvoie [].
//
// Une emprise : { id, kind, x, z, rotation, length, depth, floors, side, s, overhead }. `overhead` : posée sur le tunnel, la
// voiture passe dessous et ne la heurte pas.
// Repère comme lib/city-layout.js
// (`rotation` : cap du repère local, x le long de la piste, z vers l'extérieur).

import { STREET_WALL } from './circuit-features.js'
import { settingOf } from './circuit-setting.js'
import { indexAt, offsetPoint, pointAt } from './drive-track.js'
import { nearPitLane } from './pit-lane.js'
import { TUNNEL } from './tunnel.js'

// `near` : écart du bord de la glissière à la façade, au plus près ; la façade recule tant qu'elle ne tient pas.
export const LANDMARKS = [
  // Place du Casino (choix de Dylan, 2026-12-01 : « refaire la place »). D'après la photo de la place (Commons, Puig
  // Vilado, CC BY-SA 3.0) et les coordonnées Wikidata (CC0) : à l'intérieur du virage du Casino (s ≈ 880), le jardin
  // rond, puis le parvis où les voitures sont garées, puis la façade du Casino tournée vers le virage ; en face, de
  // l'autre côté de la piste, l'Hôtel de Paris ; le Café de Paris à gauche après le virage. `facing` : posé du côté
  // `side`, façade tournée vers le point de la piste à l'abscisse `s` ; `behind` : au-delà d'un autre repère, avec
  // `gap` m entre les deux. Tailles : jugement de Claude (ordre de grandeur des photos), plan [À FOURNIR].
  { id: 'jardin-casino', kind: 'roundgarden', facing: { s: 880, side: 'right' }, length: 40, depth: 30, floors: 0 },
  { id: 'casino', kind: 'casino', facing: { s: 880, side: 'right', behind: 'jardin-casino', gap: 9 }, length: 96, depth: 50, floors: 6 },
  { id: 'cafe-de-paris', kind: 'cafe', side: 'left', s: 958, length: 62, depth: 46, floors: 3, near: 7 },
  { id: 'jardins', kind: 'garden', side: 'right', s: 1055, length: 58, depth: 34, floors: 0, near: 6, close: 40 },
  // Fontaine du Casino : OpenStreetMap (way 572935479, « Fontaine du Casino ») la met à gauche, vers s 898, bassin
  // d'environ 8 m de diamètre. Recalage à 25 m près : elle est posée au plus près de la glissière. Son dessin
  // (vasque, jets) est un jugement de Claude, photos [À FOURNIR]. `late` : posée après les immeubles (voir
  // lib/circuit-scenery.js), pour ne pas changer la disposition du reste de la ville.
  { id: 'fontaine-casino', kind: 'fountain', side: 'left', s: 898, length: 12, depth: 12, floors: 0, near: 6, close: 30, late: true },
  // Hôtel de Paris (Wikidata Q1279896 : à gauche vers s 878, 9 étages) : façade crème, dômes d'ardoise sombre aux angles,
  // stores blancs au rez-de-chaussée (photo de la place). Emprise : jugement de Claude.
  { id: 'hotel-de-paris', kind: 'grandhotel', side: 'left', s: 862, length: 64, depth: 36, floors: 9, near: 6, close: 24 },
  // Le Fairmont, en deux morceaux : sur la voûte du tunnel (la route passe dessous, Wikipédia : « running under the
  // Fairmont Hotel ») et à l'extérieur de l'épingle, façade tournée vers le virage (photos Commons : l'hôtel fait face à
  // l'île plantée du virage). 7 étages (Wikidata Q18216800, P1101). Emprises : jugement de Claude, plan `[À FOURNIR]`.
  // Stade nautique Rainier-III, la « Piscine » qui donne son nom au virage (Wikipédia en, CC BY-SA 4.0 : bassin d'eau de mer
  // aux dimensions olympiques, plongeoirs de 1 à 10 m). Côté : à droite de la piste entre le Tabac et la Piscine, entre
  // elle et la ligne droite (point Wikidata Q13385309, CC0 ; photo Commons « Piscine de Monaco.jpg », Zil, CC BY-SA 3.0,
  // lue seulement : le bassin est entre la route du quai et le boulevard Albert-Ier). Emprise, plage et bâtiment bas :
  // jugement de Claude d'après la photo, plan [À FOURNIR].
  // 2026-12-12 : modèle Sculta, emprise 46 × 36 m (bassin 38 × 25 m, choix de Dylan). Posée à s 2580, entre les chicanes
  // 13-14 (s 2471) et 15-16 (s 2635) : les virages 13 à 16 contournent la piscine (Wikipédia en, formula1.com) et le tracé y
  // laisse 70 à 80 m d'axe en axe, contre 45 m à s 2390 où rien de cette taille ne tient. Position **non confirmée** par un plan.
  // `late` : posée après la ville (comme la fontaine), sinon changer son emprise décalait 130 immeubles ailleurs dans Monaco.
  // 2026-12-14 : la voie des stands de Monaco passe maintenant entre la ligne droite et elle (docs/SPEC-MONACO-STANDS.md) ;
  // `pitMargin` : en vrai, seule une clôture les sépare, la marge de 6 m des autres repères ne tient pas dans le couloir.
  { id: 'piscine', kind: 'pool', side: 'right', s: 2580, length: 46, depth: 36, floors: 0, near: 6, close: 8, late: true, pitMargin: 1 },
  { id: 'hotel-tunnel', kind: 'hotel', over: { length: 70, depth: 34 }, floors: 7 },
  { id: 'hotel-epingle', kind: 'hotel', plot: { s: 1218, side: 'right', length: 56, depth: 28 }, floors: 7 },
]

// Repères des autres villes (2026-12-06, première tranche, à valider par Dylan : ces circuits ne sont pas dans LIVE).
// Côté et virage d'après Wikipédia (en, CC BY-SA 4.0, faits seulement), dimensions d'après Wikipédia ; emplacement exact
// et orientation : jugement de Claude, plan [À FOURNIR]. Volumes nus, sans écran, enseigne ni logo.
export const LANDMARKS_BY_CIRCUIT = {
  22: LANDMARKS,
  // Las Vegas : « a long, sweeping left turn that encircles the Sphere arena », après Koval Lane (s ≈ 1720 à 2030 sur le
  // tracé MultiViewer). Sphere (Wikidata Q60749353) : 157 m de large, 112 m de haut.
  // `clear` : en vrai la Sphere est entourée de parkings et de rues larges ; sans cette place, les tours la cachaient.
  152: [{ id: 'sphere', kind: 'sphere', plot: { s: 1880, side: 'left', length: 157, depth: 157, reach: 240 }, floors: 0, clear: 110 }],
  // Singapour : « Running down towards turn 18 passes the 165 m tall Singapore Flyer », stands « next to the Singapore
  // Flyer » (voie des stands à gauche, virage 18 à gauche, s ≈ 4600). Roue de 150 m sur un terminal de trois étages.
  // `clear` : la roue est au bord de la baie, au milieu d'espaces ouverts ; sans cette place, les tours la cachaient.
  61: [{ id: 'flyer', kind: 'wheel', plot: { s: 4520, side: 'left', length: 90, depth: 40, reach: 200 }, floors: 3, clear: 45 }],
}

const CLEAR = STREET_WALL + 5.5 // m entre l'axe-bord de la piste et un repère : la glissière puis de quoi respirer
const SHIFTS = [0, 6, -6, 12, -12, 18, -18, 24, -24, 32, -32, 40, -40, 50, -50] // m le long de la rue
const LENGTHS = [1, 0.88, 0.76, 0.64, 0.5]
const PIT_MARGIN = 6 // m autour de la voie des stands (la piscine est entre elle et la Piscine)
const CLOSE = 16 // m : de combien une façade peut reculer avant qu'on préfère raccourcir le bâtiment
const sign = (side) => (side === 'right' ? 1 : -1)
const cache = new WeakMap()

// Points de l'emprise (repère monde) : grille 7 × 4, plus serrée pour une grande emprise (la Sphere fait 157 m : à
// 26 m d'écart, une rue passait entre deux points sans être vue). Au plus 20 m entre deux points.
function samples(rect) {
  const c = Math.cos(rect.rotation)
  const s = Math.sin(rect.rotation)
  const points = []
  const across = Math.max(6, Math.ceil(rect.length / 20))
  const deep = Math.max(3, Math.ceil(rect.depth / 20))
  for (let i = 0; i <= across; i += 1) {
    for (let j = 0; j <= deep; j += 1) {
      const lx = (i / across - 0.5) * rect.length
      const lz = (j / deep - 0.5) * rect.depth
      points.push({ x: rect.x + lx * c + lz * s, z: rect.z - lx * s + lz * c })
    }
  }
  return points
}

const overlap = (a, b, margin) => {
  const dx = b.x - a.x
  const dz = b.z - a.z
  for (const rect of [a, b]) {
    const c = Math.cos(rect.rotation)
    const s = Math.sin(rect.rotation)
    for (const [ax, az] of [[c, -s], [s, c]]) {
      const ext = (r) => (r.length / 2) * Math.abs(ax * Math.cos(r.rotation) - az * Math.sin(r.rotation)) + (r.depth / 2) * Math.abs(ax * Math.sin(r.rotation) + az * Math.cos(r.rotation))
      if (Math.abs(dx * ax + dz * az) > ext(a) + ext(b) + margin) return false
    }
  }
  return true
}

// `nearest(x, z, limit)` : distance à la piste (voir makeNearest) ; `forbidden(x, z)` : eau, tunnel.
export function getLandmarks(track, { nearest, forbidden = () => false }) {
  const list = LANDMARKS_BY_CIRCUIT[String(track?.key)]
  if (!list || !track.points || settingOf(track) !== 'urban') return [] // hors LIVE, le décor générique n'a pas de repères
  if (cache.has(track)) return cache.get(track)
  const edge = track.width / 2
  const need = edge + CLEAR
  const free = (rect, others, pitMargin = PIT_MARGIN) =>
    samples(rect).every((point) => nearest(point.x, point.z, need) >= need && !forbidden(point.x, point.z) && !nearPitLane(track, point.x, point.z, pitMargin)) && others.every((other) => !overlap(rect, other, 3))
  const placed = []

  for (const landmark of list) {
    if (landmark.facing) {
      const found = facingPlot(track, landmark, placed, free, need)
      if (found) placed.push(found)
      continue
    }
    if (landmark.over) {
      // Au-dessus du tunnel : centré sur son axe, loin de la route (celle-ci passe dessous), sans tenir compte du tunnel.
      const s = (TUNNEL.from + TUNNEL.to) / 2
      const centre = track.points[indexAt(track, s)]
      const rect = { x: centre.x, z: centre.z, rotation: pointAt(track, s).heading, length: landmark.over.length, depth: landmark.over.depth }
      placed.push({ ...rect, id: landmark.id, kind: landmark.kind, floors: landmark.floors, side: 'over', s, overhead: true })
      continue
    }
    if (landmark.plot) {
      const { s, side, length, depth, reach = 90 } = landmark.plot
      const index = indexAt(track, s)
      const apex = track.points[index]
      const heading = pointAt(track, s).heading
      let found = null
      // Le terrain libre le plus proche de l'apex, du côté `side` de la piste, sans toucher à un autre tronçon.
      for (let radius = 0; radius <= reach && !found; radius += 2) {
        for (let angle = 0; angle < 360 && !found; angle += 6) {
          const x = apex.x + Math.cos((angle * Math.PI) / 180) * radius
          const z = apex.z + Math.sin((angle * Math.PI) / 180) * radius
          const left = offsetPoint(track, index, -1)
          const across = (x - apex.x) * (left.x - apex.x) + (z - apex.z) * (left.z - apex.z)
          if ((across > 0) !== (side === 'left')) continue
          const rect = { x, z, rotation: heading, length, depth }
          if (free(rect, placed)) found = rect
        }
      }
      if (!found) continue
      placed.push({ ...found, id: landmark.id, kind: landmark.kind, floors: landmark.floors, side, s, ...(landmark.clear ? { clear: landmark.clear } : {}) })
      continue
    }
    const wall = edge + STREET_WALL
    let found = null
    // Le plus long d'abord, à moins de `CLOSE` m de la glissière ; à longueur égale, au plus près de la piste, puis le
    // moins décalé le long de la rue. Sans place, on raccourcit.
    for (const share of LENGTHS) {
      for (let near = landmark.near; near <= landmark.near + (landmark.close ?? CLOSE) && !found; near += 1) {
        for (const shift of SHIFTS) {
          const index = indexAt(track, landmark.s + shift)
          const heading = pointAt(track, landmark.s + shift).heading
          const length = Math.round(landmark.length * share)
          const centre = offsetPoint(track, index, sign(landmark.side) * (wall + near + landmark.depth / 2))
          const rect = { x: centre.x, z: centre.z, rotation: heading + (landmark.side === 'right' ? 0 : Math.PI), length, depth: landmark.depth }
          if (free(rect, placed, landmark.pitMargin)) {
            found = { ...rect, id: landmark.id, kind: landmark.kind, floors: landmark.floors, side: landmark.side, s: landmark.s + shift, ...(landmark.late ? { late: true } : {}) }
            break
          }
        }
      }
      if (found) break
    }
    if (found) placed.push(found)
  }
  const casino = placed.find((landmark) => landmark.kind === 'casino')
  if (casino) casino.cars = forecourtCars(track, casino, nearest)
  cache.set(track, placed)
  return placed
}

// Repère tourné vers un point de la piste (le sommet d'un virage) : on cherche, du côté `side`, la plus petite
// distance où l'emprise tient, en faisant pivoter un peu la direction (jusqu'à 30°) puis en raccourcissant.
function facingPlot(track, landmark, placed, free, need) {
  const { s, side, behind, gap = 0 } = landmark.facing
  const index = indexAt(track, s)
  const apex = track.points[index]
  const out = offsetPoint(track, index, sign(side))
  const normal = Math.atan2(out.x - apex.x, out.z - apex.z)
  const anchor = behind ? placed.find((other) => other.id === behind) : null
  const start = anchor ? anchor.reach + gap : need
  for (const share of LENGTHS) {
    for (let front = start; front <= start + 30; front += 1) {
      for (const turn of [0, 6, -6, 12, -12, 18, -18, 24, -24, 30, -30]) {
        const angle = normal + (turn * Math.PI) / 180
        const along = front + landmark.depth / 2
        const x = apex.x + Math.sin(angle) * along
        const z = apex.z + Math.cos(angle) * along
        // Façade (côté -z local) tournée vers le sommet : la direction locale +z pointe à l'opposé.
        const rect = { x, z, rotation: angle, length: Math.round(landmark.length * share), depth: landmark.depth }
        if (free(rect, placed)) {
          return { ...rect, id: landmark.id, kind: landmark.kind, floors: landmark.floors, side, s, reach: front + landmark.depth }
        }
      }
    }
  }
  return null
}

// Voitures garées devant le Casino : parallèles à la façade, entre elle et la glissière, hors de l'avant-corps (marquise
// et piliers) et des deux tours qui l'encadrent (photo de la place, Commons : les tours flanquent l'entrée et l'horloge,
// elles ne sont pas aux angles). Formes génériques, sans marque. Leur présence pendant un Grand Prix est un
// jugement de Claude (l'image connue est celle de la place hors course), à confirmer par Dylan.
export const FORECOURT = {
  car: { length: 4.6, width: 1.9 }, // m : un grand coupé (jugement de Claude)
  fromFacade: 3.2, // m de la façade au milieu de la voiture
  gap: 1.8, // m entre deux voitures
  porch: 0.3, // part de la longueur du Casino occupée par l'avant-corps (comme dans components/drive-landmarks.js)
  tower: 11, // m : largeur de chacune des deux tours, de part et d'autre de l'avant-corps
  behind: 1.2, // m : une voiture reste au moins à cela derrière la glissière
}

export function forecourtCars(track, casino, nearest) {
  const { car, fromFacade, gap, porch, tower, behind } = FORECOURT
  const wall = track.width / 2 + STREET_WALL + behind
  const front = -casino.depth / 2 - fromFacade
  const cos = Math.cos(casino.rotation)
  const sin = Math.sin(casino.rotation)
  const world = (lx, lz) => ({ x: casino.x + lx * cos + lz * sin, z: casino.z - lx * sin + lz * cos })
  const cars = []
  const limit = casino.length / 2 - 1
  const porchHalf = (casino.length * porch) / 2 + tower + 3
  for (let along = -limit + car.length / 2; along <= limit - car.length / 2; along += car.length + gap) {
    if (Math.abs(along) < porchHalf + car.length / 2) continue
    const clear = [-1, 1].every((a) => [-1, 1].every((b) => {
      const point = world(along + (a * car.length) / 2, front + (b * car.width) / 2)
      return nearest(point.x, point.z, wall + 1) >= wall
    }))
    if (!clear) continue
    const centre = world(along, front)
    cars.push({ ...centre, rotation: casino.rotation, along, length: car.length, width: car.width, seed: cars.length })
  }
  return cars
}
