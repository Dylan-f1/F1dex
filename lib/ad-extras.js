// Formats publicitaires B, C, D (lib/ad-slots.js, AD_FORMATS) : passerelle au-dessus de la piste, écran fixe, bâches
// de tribune. Placement seul, sans three.js : module pur, testé avec `node --test`, appelé par lib/circuit-scenery.js
// qui lui passe ses outils de recherche de place. Le dessin est dans components/drive-scenery.js.
//
// Positions en mètres dans le repère de la piste ; `heading` : cap de la piste au point (x local le long de la piste,
// z local vers la droite) ; `rotation` : comme pour les panneaux, la face visible regarde vers le z local négatif.

import { AD_FORMATS, AD_SLOTS } from './ad-slots.js'
import { indexAt, offsetPoint, pointAt } from './drive-track.js'
import { relOf } from './pit-lane.js'

const STRAIGHT = 1 / 400 // courbure moyenne maximale (sur 20 m) d'une « ligne droite »
const SMOOTH = 20 // m : la ligne centrale de MultiViewer est bruitée, on moyenne la courbure sur cette longueur

// Lignes droites du circuit : [{ from, to, length }] en abscisse s (from peut dépasser la longueur : bouclage).
export function straightRuns(track) {
  const count = track.points.length
  const window = Math.max(1, Math.round(SMOOTH / 2 / track.spacing))
  const straight = Array.from({ length: count }, (_, index) => {
    let sum = 0
    for (let step = -window; step <= window; step += 1) sum += track.curvature[(((index + step) % count) + count) % count]
    return Math.abs(sum / (2 * window + 1)) < STRAIGHT
  })
  const start = straight.indexOf(false)
  if (start < 0) return [{ from: 0, to: track.length, length: track.length }]
  const runs = []
  let first = null
  for (let step = 1; step <= count; step += 1) {
    const index = (start + step) % count
    if (straight[index] && first === null) first = start + step
    if ((!straight[index] || step === count) && first !== null) {
      const from = first * track.spacing
      const to = (start + step) * track.spacing
      runs.push({ from, to, length: to - from })
      first = null
    }
  }
  return runs.sort((a, b) => b.length - a.length)
}

const distanceAlong = (track, a, b) => {
  const gap = Math.abs((((a - b) % track.length) + track.length) % track.length)
  return Math.min(gap, track.length - gap)
}

// `ctx` : { nearest(x, z, limit), behind(index, side) (écart du pied de la glissière, ou du bord du gravier),
// forbidden(x, z), drop(index, x, z) (de combien le sol est sous la piste), free(rect) (aucune autre emprise), boards,
// lane (voie des stands ou null), stands, random }.
export function placeAdExtras(track, ctx) {
  const runs = straightRuns(track)
  const bridge = placeBridge(track, ctx, runs)
  const screen = placeScreen(track, ctx, runs, bridge)
  const banners = placeBanners(ctx)
  return { bridge, screen, banners }
}

const slotOf = (random) => Math.floor(random() * AD_SLOTS.length) % AD_SLOTS.length

// Hors de la voie des stands et de ses abords.
function clearOfPit(track, lane, s, margin) {
  if (!lane) return true
  const rel = relOf(track, s)
  return rel < lane.entry - margin || rel > lane.exit + margin
}

function placeBridge(track, ctx, runs) {
  const rules = AD_FORMATS.bridge
  for (const run of runs) {
    if (run.length < rules.minStraight) break
    const middle = (run.from + run.to) / 2
    for (const shift of [0, 20, -20, 40, -40, 60, -60]) {
      const s = (((middle + shift) % track.length) + track.length) % track.length
      if (distanceAlong(track, s, 0) < rules.fromStart) continue
      if (!clearOfPit(track, ctx.lane, s, rules.fromPit)) continue
      const index = indexAt(track, s)
      const legs = ['left', 'right'].map((side) => ({ side, across: (side === 'right' ? 1 : -1) * (ctx.behind(index, side) + 0.6) }))
      if (legs[1].across - legs[0].across > rules.maxSpan) continue
      const spot = pointAt(track, s)
      const feet = legs.map((leg) => offsetPoint(track, index, leg.across))
      if (ctx.boards.some((board) => feet.some((foot) => Math.hypot(board.x - foot.x, board.z - foot.z) < rules.fromBoard))) continue
      const ok = feet.every((foot, at) => {
        const own = Math.abs(legs[at].across)
        if (ctx.nearest(foot.x, foot.z, own + 3) < own - 4) return false // un autre tronçon est plus près
        if (ctx.forbidden(foot.x, foot.z)) return false
        return ctx.free({ x: foot.x, z: foot.z, rotation: spot.heading, length: 1.4, depth: 1.4 })
      })
      if (!ok) continue
      return { x: spot.x, z: spot.z, heading: spot.heading, s, legs, slot: slotOf(ctx.random) }
    }
  }
  return null
}

function placeScreen(track, ctx, runs, bridge) {
  // Monaco : sur le toit du bâtiment des stands (aucune place derrière la glissière).
  const roof = roofScreen(track, ctx)
  if (roof) return roof
  // Du côté opposé aux stands de préférence ; sans voie des stands, à gauche d'abord.
  const first = ctx.lane ? (ctx.lane.sign > 0 ? 'left' : 'right') : 'left'
  for (const side of [first, first === 'left' ? 'right' : 'left']) {
    const found = screenOn(track, ctx, runs, bridge, side)
    if (found) return found
  }
  return null
}

// Écran posé sur le toit du premier bloc de garages, côté piste, tourné vers les voitures qui arrivent du virage 19.
// `ctx.pit` : le bâtiment des stands de lib/circuit-scenery.js (`blocks` : les groupes de garages de Monaco, dont le
// repère a son x vers l'arrière de la piste et son z vers la piste). Repère de l'écran : sa face visible regarde vers
// son z local négatif, comme pour l'écran au sol ; il est tourné de `turn` rad vers la piste par rapport à l'arrière.
function roofScreen(track, ctx) {
  const rules = AD_FORMATS.screen
  const block = ctx.pit?.blocks?.[0]
  if (!block) return null
  const { rise, base, fromEnd, fromBack, turn } = rules.roof
  const lx = block.length / 2 - fromEnd
  const lz = block.depth / 2 - fromBack
  const x = block.x + lx * Math.cos(block.rotation) + lz * Math.sin(block.rotation)
  const z = block.z - lx * Math.sin(block.rotation) + lz * Math.cos(block.rotation)
  // Cap de la piste à ce bloc : le repère du bloc est tourné d'un demi-tour (garages à droite de la piste).
  const heading = block.rotation - (block.side === 'right' ? Math.PI : 0)
  const rotation = heading - turn + Math.PI / 2
  return { x, z, rotation, length: rules.width, depth: 1.5, side: block.side, s: ((block.rel % track.length) + track.length) % track.length, slot: slotOf(ctx.random), roof: { rel: block.rel, rise: ctx.pit.height + rise, base } }
}

function screenOn(track, ctx, runs, bridge, side) {
  const rules = AD_FORMATS.screen
  const sign = side === 'right' ? 1 : -1
  for (const run of runs) {
    if (run.length < rules.minStraight) break
    // Vers la fin de la ligne droite : on le voit en arrivant, sans qu'il soit dans le virage.
    for (const share of [0.7, 0.6, 0.8, 0.5]) {
      const s = (((run.from + run.length * share) % track.length) + track.length) % track.length
      if (distanceAlong(track, s, 0) < rules.fromStart) continue
      if (bridge && distanceAlong(track, s, bridge.s) < rules.fromBridge) continue
      if (!clearOfPit(track, ctx.lane, s, 30)) continue
      const index = indexAt(track, s)
      const offset = ctx.behind(index, side) + rules.back
      const centre = offsetPoint(track, index, sign * offset)
      const heading = pointAt(track, s).heading
      const rotation = side === 'right' ? heading + rules.turn : heading + Math.PI - rules.turn
      const rect = { x: centre.x, z: centre.z, rotation, length: rules.width, depth: 1.5 }
      const corners = [-1, 1].map((end) => ({ x: rect.x + (end * rect.length * Math.cos(rotation)) / 2, z: rect.z - (end * rect.length * Math.sin(rotation)) / 2 }))
      // Seul son tronçon est près de lui (pas un creux entre deux rues), et le sol n'y est pas plus bas que la piste :
      // derrière un mur de soutènement, on ne le verrait pas.
      const close = offset - 4 // un coin, tourné vers la piste, en est un peu plus près que le centre
      const beyond = offsetPoint(track, index, sign * (offset + 20))
      const ok =
        [centre, ...corners].every((point) => ctx.nearest(point.x, point.z, close) >= close && !ctx.forbidden(point.x, point.z) && ctx.drop(index, point.x, point.z) <= rules.maxDrop) &&
        ctx.nearest(beyond.x, beyond.z, offset + 14) >= offset + 14
      if (!ok || !ctx.free(rect)) continue
      return { ...rect, side, s, slot: slotOf(ctx.random) }
    }
  }
  return null
}

function placeBanners(ctx) {
  const rules = AD_FORMATS.banner
  return ctx.stands
    .map((stand, index) => ({ stand, index }))
    .sort((a, b) => Number(b.stand.roof) - Number(a.stand.roof) || b.stand.length - a.stand.length)
    .slice(0, rules.max)
    .map(({ stand, index }) => ({ stand: index, roof: Boolean(stand.roof), length: Math.min(rules.most, stand.length * rules.share), slot: slotOf(ctx.random) }))
}
