// Trajectoire proposée au pilote (module pur, testé) : la ligne la moins courbée qui tient dans la piste, donc large à
// l'entrée, au plus près à l'intérieur, large à la sortie. Calculée d'après la seule forme du tracé : elle ignore la
// vitesse, le relief et le freinage. La trace de gomme du décor a son propre calcul, plus simple (scenery-layout.js).

import { offsetPoint } from './drive-track.js'

export const GUIDE_MARGIN = 1.4 // m entre la ligne et le bord de la piste : la demi-voiture et un peu d'air
// Flèches affichées devant la voiture : une tous les `spacing` m, de `from` à `to` m, rapetissées aux deux bouts. Elles
// partent de la voiture et rejoignent la ligne en `blend.seconds` secondes de route, entre `blend.min` et `blend.max` m.
export const GUIDE_ARROWS = { spacing: 7, from: 7, to: 130, grow: 4, fade: 36, blend: { seconds: 0.8, min: 30, max: 70 } }
// [écart entre les points ajustés, nombre de passes] : d'abord à gros traits, puis de plus en plus fin.
const PASSES = [[16, 600], [8, 400], [4, 300], [2, 200], [1, 200]]
const BOOST = 1.6 // chaque ajustement va un peu au-delà de sa cible : convergence plus rapide

const cache = new WeakMap()

// Écart à l'axe (m, positif = droite) à chaque échantillon de la piste.
export function guideLine(track) {
  if (!cache.has(track)) cache.set(track, compute(track))
  return cache.get(track)
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

// Point à `offset` m à droite de l'axe, à l'abscisse `s` : la normale est interpolée d'un échantillon au suivant, le
// point ne saute donc pas d'un segment à l'autre dans les virages.
function between(track, s) {
  const { points, cumulative, length } = track
  const wrapped = ((s % length) + length) % length
  let low = 0
  let high = points.length - 1
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (cumulative[middle] <= wrapped) low = middle
    else high = middle - 1
  }
  const span = cumulative[low + 1] - cumulative[low]
  return { index: low, next: (low + 1) % points.length, t: span === 0 ? 0 : (wrapped - cumulative[low]) / span }
}

function lateralPoint(track, s, offset) {
  const { points } = track
  const count = points.length
  const { index, next, t } = between(track, s)
  const normal = (i) => {
    const before = points[(i - 1 + count) % count]
    const after = points[(i + 1) % count]
    const length = Math.hypot(after.x - before.x, after.z - before.z) || 1
    return { x: -(after.z - before.z) / length, z: (after.x - before.x) / length }
  }
  const a = normal(index)
  const b = normal(next)
  const x = a.x + (b.x - a.x) * t
  const z = a.z + (b.z - a.z) * t
  const unit = Math.hypot(x, z) || 1
  return {
    x: points[index].x + (points[next].x - points[index].x) * t + (x / unit) * offset,
    z: points[index].z + (points[next].z - points[index].z) * t + (z / unit) * offset,
  }
}

// Écart de la trajectoire à l'axe, à n'importe quelle abscisse.
export function guideOffsetAt(track, s) {
  const offsets = guideLine(track)
  const { index, next, t } = between(track, s)
  return offsets[index] + (offsets[next] - offsets[index]) * t
}

// Les flèches devant la voiture (`s`, `offset`, `speed` en m/s). Elles occupent des places fixes sur la piste (la
// voiture roule dessus) ; leur chemin part de la voiture et rejoint la trajectoire. `heading` : même convention que
// `pointAt` ; `scale` : de 0 à 1.
export function guideArrows(track, { s, offset, speed }) {
  const { spacing, from, to, grow, fade, blend } = GUIDE_ARROWS
  const step = track.length / Math.round(track.length / spacing) // même écart partout, raccord du tour compris
  const reach = clamp(speed * blend.seconds, blend.min, blend.max)
  const aside = offset - guideOffsetAt(track, s)
  const path = (ahead) => {
    const share = clamp(ahead / reach, 0, 1)
    const kept = 1 - share * share * (3 - 2 * share)
    const lateral = guideOffsetAt(track, s + ahead) + aside * kept
    return { ...lateralPoint(track, s + ahead, lateral), offset: lateral }
  }
  const arrows = []
  for (let k = Math.ceil((s + from) / step); k * step <= s + to; k += 1) {
    const ahead = k * step - s
    const back = path(ahead - 1)
    const front = path(ahead + 1)
    arrows.push({
      ...path(ahead),
      s: k * step,
      ahead,
      heading: Math.atan2(-(front.z - back.z), front.x - back.x),
      scale: clamp(Math.min((ahead - from) / grow, (to - ahead) / fade), 0, 1),
    })
  }
  return arrows
}

function compute(track) {
  const { points, curvature, spacing } = track
  const count = points.length
  const limit = track.width / 2 - GUIDE_MARGIN
  // Bornes de l'écart, resserrées à l'intérieur des virages très fermés (comme offsetPoint le fait).
  const bound = (index, offset) => {
    const before = points[(index - 1 + count) % count]
    const after = points[(index + 1) % count]
    const length = Math.hypot(after.x - before.x, after.z - before.z) || 1
    const spot = offsetPoint(track, index, offset)
    return (-(after.z - before.z) * (spot.x - points[index].x) + (after.x - before.x) * (spot.z - points[index].z)) / length
  }
  const low = points.map((_, index) => bound(index, -limit))
  const high = points.map((_, index) => bound(index, limit))
  const offsets = new Float64Array(count)
  const clip = (index, offset) => Math.min(high[index], Math.max(low[index], offset))

  for (const [step, rounds] of PASSES) {
    const nodes = []
    for (let index = 0; index + step / 2 < count; index += step) nodes.push(index)
    const size = nodes.length
    const around = (n) => (n + size) % size
    const gap = step * spacing
    // Virage du tracé autour de chaque point ajusté, ramené à son écart avec les voisins.
    const turn = nodes.map((index) => {
      let sum = 0
      for (let k = -Math.floor(step / 2); k < Math.ceil(step / 2); k += 1) sum += curvature[(index + k + count) % count]
      return (sum / step) * gap * gap
    })
    // La courbure restante de la ligne (à `gap²` près) est celle du tracé moins ce que l'écart redresse. Chaque point
    // prend l'écart qui rend la somme de ses carrés la plus petite, ses voisins ne bougeant pas.
    const bend = Float64Array.from(turn, (value, n) => 2 * value - turn[around(n - 1)] - turn[around(n + 1)])
    const o = Float64Array.from(nodes, (index) => offsets[index])
    const lows = Float64Array.from(nodes, (index) => low[index])
    const highs = Float64Array.from(nodes, (index) => high[index])
    const [a, b, c, d] = [-2, -1, 1, 2].map((shift) => Int32Array.from(nodes, (_, n) => around(n + shift)))
    for (let round = 0; round < rounds; round += 1) {
      for (let n = 0; n < size; n += 1) {
        const change = -(bend[n] + o[a[n]] - 4 * o[b[n]] + 6 * o[n] - 4 * o[c[n]] + o[d[n]]) / 6
        o[n] = Math.min(highs[n], Math.max(lows[n], o[n] + BOOST * change))
      }
    }
    nodes.forEach((index, n) => {
      offsets[index] = o[n]
    })
    // Les points intermédiaires se placent entre leurs voisins ajustés, pour la passe suivante.
    for (let n = 0; n < size; n += 1) {
      const from = nodes[n]
      const to = n + 1 < size ? nodes[n + 1] : count
      const end = offsets[to % count]
      for (let index = from + 1; index < to; index += 1) {
        offsets[index] = clip(index, offsets[from] + ((end - offsets[from]) * (index - from)) / (to - from))
      }
    }
  }
  return offsets
}
