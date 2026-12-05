import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack, buildDriveTrack, pointAt } from '../lib/drive-track.js'
import { GUIDE_ARROWS, GUIDE_MARGIN, guideArrows, guideLine, guideOffsetAt } from '../lib/racing-line.js'
import { buildTrack } from '../lib/track.js'

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const tracks = [
  ['fictif', buildDriveTrack()],
  ...Object.entries(fixtures).map(([name, data]) => [name, buildCircuitTrack(buildTrack(data).points, { key: name })]),
]

// Somme des carrés des courbures d'une ligne fermée : plus elle est petite, plus la ligne est facile à suivre.
function bending(track, offsets) {
  const count = track.points.length
  const spot = (index) => {
    const i = (index + count) % count
    const before = track.points[(i - 1 + count) % count]
    const after = track.points[(i + 1) % count]
    const length = Math.hypot(after.x - before.x, after.z - before.z)
    return {
      x: track.points[i].x - ((after.z - before.z) / length) * offsets[i],
      z: track.points[i].z + ((after.x - before.x) / length) * offsets[i],
    }
  }
  let sum = 0
  for (let index = 0; index < count; index += 1) {
    const [a, b, c] = [spot(index - 1), spot(index), spot(index + 1)]
    const turn = Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z))
    sum += (turn * turn) / Math.hypot(b.x - a.x, b.z - a.z)
  }
  return sum
}

test('la trajectoire reste dans la piste, à distance des bords', () => {
  for (const [name, track] of tracks) {
    const limit = track.width / 2 - GUIDE_MARGIN
    for (const offset of guideLine(track)) assert.ok(Math.abs(offset) <= limit + 1e-6, `${name} ${offset}`)
  }
})

test('elle courbe bien moins que le milieu de la piste', () => {
  for (const [name, track] of tracks) {
    const middle = bending(track, new Array(track.points.length).fill(0))
    const line = bending(track, guideLine(track))
    assert.ok(line < 0.8 * middle, `${name} ${(line / middle).toFixed(2)}`)
  }
})

test('elle ne fait aucun crochet, raccord du tour compris', () => {
  for (const [name, track] of tracks) {
    const offsets = guideLine(track)
    for (let index = 0; index < offsets.length; index += 1) {
      const step = Math.abs(offsets[(index + 1) % offsets.length] - offsets[index])
      // Dans une chicane serrée, la ligne passe d’un bord à l’autre en une vingtaine de mètres.
      assert.ok(step < 1.6, `${name} à ${index} : ${step.toFixed(2)} m`)
    }
  }
})

test('dans un virage isolé, elle ouvre, vient à la corde puis ressort large', () => {
  // Un rectangle de 500 sur 320 m aux angles arrondis (rayon 40 m).
  const [wide, tall, radius] = [500, 320, 40]
  const control = []
  const corners = [
    [wide - radius, radius, -90],
    [wide - radius, tall - radius, 0],
    [radius, tall - radius, 90],
    [radius, radius, 180],
  ]
  corners.forEach(([x, z, from], index) => {
    for (let angle = from; angle <= from + 90; angle += 15) {
      control.push({ x: x + radius * Math.cos((angle * Math.PI) / 180), z: z + radius * Math.sin((angle * Math.PI) / 180) })
    }
    const [nextX, nextZ, nextFrom] = corners[(index + 1) % 4]
    const to = { x: nextX + radius * Math.cos((nextFrom * Math.PI) / 180), z: nextZ + radius * Math.sin((nextFrom * Math.PI) / 180) }
    const last = control.at(-1)
    for (let share = 0.2; share < 0.9; share += 0.2) control.push({ x: last.x + (to.x - last.x) * share, z: last.z + (to.z - last.z) * share })
  })
  const track = buildDriveTrack({ control })
  const offsets = guideLine(track)
  const count = track.points.length
  const sharpest = track.curvature.reduce((best, bend, index) => (Math.abs(bend) > Math.abs(track.curvature[best]) ? index : best), 0)
  const inside = -Math.sign(track.curvature[sharpest]) // positif = droite ; l'intérieur est du côté opposé au signe
  const along = (metres) => offsets[(sharpest + Math.round(metres / track.spacing) + count) % count] * inside
  const most = (from, to) => Math.max(...Array.from({ length: (to - from) / 5 + 1 }, (_, k) => along(from + k * 5)))
  const least = (from, to) => Math.min(...Array.from({ length: (to - from) / 5 + 1 }, (_, k) => along(from + k * 5)))
  assert.ok(most(-35, 35) > 3, `corde ${most(-35, 35).toFixed(2)} m`)
  assert.ok(least(-120, -40) < -3, `entrée ${least(-120, -40).toFixed(2)} m`)
  assert.ok(least(40, 120) < -3, `sortie ${least(40, 120).toFixed(2)} m`)
})

const onLine = (track, s, speed = 50) => guideArrows(track, { s, offset: guideOffsetAt(track, s), speed })

test('les flèches sont devant la voiture, régulièrement espacées, raccord du tour compris', () => {
  for (const [name, track] of tracks) {
    for (const s of [0, track.length / 3, track.length - 20]) {
      const arrows = onLine(track, s)
      assert.ok(arrows.length > 15, `${name} ${arrows.length}`)
      arrows.forEach((arrow, index) => {
        assert.ok(arrow.ahead >= GUIDE_ARROWS.from - 1e-6 && arrow.ahead <= GUIDE_ARROWS.to + 1e-6, `${name} ${arrow.ahead}`)
        assert.ok(arrow.scale >= 0 && arrow.scale <= 1)
        if (index > 0) assert.ok(Math.abs(arrow.ahead - arrows[index - 1].ahead - GUIDE_ARROWS.spacing) < 0.1, name)
      })
      assert.ok(arrows.at(-1).scale < 0.2 && arrows[Math.floor(arrows.length / 2)].scale === 1, name)
    }
  }
})

test('la voiture roule dessus : les flèches restent à leur place sur la piste', () => {
  const track = tracks[0][1]
  const before = onLine(track, 200)
  const after = onLine(track, 202)
  const kept = after.filter((arrow) => before.some((other) => Math.abs(other.s - arrow.s) < 1e-6))
  assert.ok(kept.length >= after.length - 1)
  for (const arrow of kept) {
    const other = before.find((candidate) => Math.abs(candidate.s - arrow.s) < 1e-6)
    assert.ok(Math.hypot(arrow.x - other.x, arrow.z - other.z) < 0.3)
  }
})

test('elles partent de la voiture puis rejoignent la trajectoire', () => {
  for (const [name, track] of tracks) {
    const s = 400
    const offset = guideOffsetAt(track, s) + 4
    const arrows = guideArrows(track, { s, offset, speed: 40 })
    const gap = (arrow) => arrow.offset - guideOffsetAt(track, arrow.s)
    // La première flèche, jusqu’à 14 m devant, reste plus près du côté de la voiture que de la trajectoire.
    assert.ok(gap(arrows[0]) > 2, `${name} départ ${gap(arrows[0]).toFixed(2)}`)
    for (const arrow of arrows) {
      if (arrow.ahead >= GUIDE_ARROWS.blend.max) assert.ok(Math.abs(gap(arrow)) < 1e-6, name)
      assert.ok(gap(arrow) <= gap(arrows[0]) + 1e-6, name)
    }
  }
})

test('chaque flèche pointe vers l’avant de la piste', () => {
  for (const [name, track] of tracks) {
    for (let s = 0; s < track.length; s += 250) {
      for (const arrow of onLine(track, s)) {
        const way = pointAt(track, arrow.s).heading
        assert.ok(Math.cos(arrow.heading - way) > 0.7, `${name} à ${arrow.s.toFixed(0)}`)
      }
    }
  }
})

test('calculée une seule fois par piste', () => {
  const track = tracks[0][1]
  assert.equal(guideLine(track), guideLine(track))
})
