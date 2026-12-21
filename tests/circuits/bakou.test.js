// Décor de Bakou (lib/circuits/bakou.js), en essai comme /garage?decor=bakou. Positions attendues : relevés OSM recalés
// sur le tracé du jeu (2026-12-15, voir l'en-tête de lib/circuits/bakou.js), avec la marge qu'impose la glissière.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeNearest, getScenery } from '../../lib/circuit-scenery.js'
import { settingOf } from '../../lib/circuit-setting.js'
import bakou from '../../lib/circuits/bakou.js'
import { rectsOverlap } from '../../lib/city-layout.js'
import { nearPitLane } from '../../lib/pit-lane.js'
import { loadCircuit, withDecor } from '../helpers/circuit.js'

// Un seul calcul du décor pour tout le fichier (la ville prend plusieurs secondes).
const decor = withDecor('bakou', () => {
  const road = loadCircuit('bakou')
  const scenery = getScenery(road)
  return { road, scenery, city: scenery.city, setting: settingOf(road), nearest: makeNearest(road) }
})
const byId = Object.fromEntries(decor.scenery.landmarks.map((landmark) => [landmark.id, landmark]))
// Distance de la face avant d'un repère (côté piste) à l'axe de la piste.
const frontOf = (landmark) => decor.nearest(landmark.x, landmark.z, 2000) - landmark.depth / 2

test('hors essai, Bakou garde le décor générique (pas `live`)', () => {
  assert.equal(bakou.live, false)
  assert.equal(settingOf(loadCircuit('bakou')), 'open')
  assert.equal(decor.setting, 'urban')
})

test('chaque repère trouve sa place, hors de la voie des stands', () => {
  assert.deepEqual(Object.keys(byId).sort(), bakou.landmarks.map((landmark) => landmark.id).sort())
  for (const landmark of decor.scenery.landmarks) {
    assert.equal(nearPitLane(decor.road, landmark.x, landmark.z, 6), false, landmark.id)
    assert.ok(frontOf(landmark) > decor.road.width / 2 + 5, `${landmark.id} derrière la glissière`) // glissière à 1,9 m du bord
  }
})

test('remparts de la vieille ville : à gauche, le long des virages 8 à 10, au plus près de la piste', () => {
  const north = byId['remparts-nord']
  const narrow = byId['remparts-passage']
  const middle = byId['remparts-milieu']
  for (const landmark of [north, middle, narrow]) assert.equal(landmark.side, 'left', landmark.id)
  assert.ok(middle.s - middle.length / 2 >= 2655 && middle.s + middle.length / 2 <= 2760, `milieu : s ${middle.s}`)
  // OSM : contour à gauche de s 2537 à 2822 (26 à 28 m jusqu'à 2700, 6 à 11 m de 2754 à 2792).
  assert.ok(north.s - north.length / 2 >= 2530 && north.s + north.length / 2 <= 2700, `nord : s ${north.s}`)
  assert.ok(narrow.s - narrow.length / 2 >= 2740 && narrow.s + narrow.length / 2 <= 2830, `passage : s ${narrow.s}`)
  // Un seul mur : les trois pièces sont du même groupe ; le trou au sommet du virage 9 (aucune place à 14 m de l'axe) reste
  // sous 60 m (mesuré : 53 m, s 2697 à 2750).
  const wall = [north, middle, narrow].sort((a, b) => a.s - b.s)
  for (const piece of wall) assert.equal(bakou.landmarks.find((spec) => spec.id === piece.id).group, 'vieille-ville', piece.id)
  for (let k = 1; k < wall.length; k += 1) assert.ok(wall[k].s - wall[k].length / 2 - (wall[k - 1].s + wall[k - 1].length / 2) < 60, `trou entre ${wall[k - 1].id} et ${wall[k].id}`)
  assert.equal(bakou.landmarks.find((spec) => spec.id === 'remparts-passage').lower, true, 'mur de soutènement devant le grand mur')
  const wallNorth = frontOf(north) + bakou.landmarks.find((spec) => spec.id === 'remparts-nord').wall
  assert.ok(wallNorth > 20 && wallNorth < 30, `face du rempart nord à ${wallNorth.toFixed(1)} m (OSM : 26 à 28)`)
  assert.ok(frontOf(narrow) < 16, `passage : face à ${frontOf(narrow).toFixed(1)} m, au plus près permis`)
})

test('mur bas sud et tour de la Vierge : à gauche de l’avenue, à la distance relevée', () => {
  const south = byId['remparts-sud']
  const maiden = byId['tour-vierge']
  for (const landmark of [south, maiden]) assert.equal(landmark.side, 'left', landmark.id)
  assert.ok(south.s - south.length / 2 >= 4380 && south.s + south.length / 2 <= 4620, `sud : s ${south.s}`)
  assert.ok(Math.abs(maiden.s - 4536) <= 30, `tour de la Vierge à s ${maiden.s} (OSM : 4536)`)
  const spec = (id) => bakou.landmarks.find((entry) => entry.id === id)
  const wall = frontOf(south) + spec('remparts-sud').wall
  assert.ok(wall > 45 && wall < 62, `mur sud à ${wall.toFixed(1)} m (OSM : 49 à 59)`)
  const tower = frontOf(maiden) + spec('tour-vierge').tower
  assert.ok(tower > 58 && tower < 80, `centre de la tour à ${tower.toFixed(1)} m (OSM : 58 m au plus près, 16,5 m de diamètre)`)
})

test('palette : pierre miel et crème (choix 4 B de Dylan), façade de pierre sans volets', () => {
  assert.equal(bakou.palette.style, 'pierre')
  const warm = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
    return r > g && g > b && r > 190 // miel ou crème : chaud et clair
  }
  for (const hex of [...bakou.palette.walls, ...bakou.palette.tall]) assert.ok(warm(hex), hex)
})

test('boulevard : un parc à droite de la ligne droite du bord de mer, sans immeuble', () => {
  const parks = decor.scenery.landmarks.filter((landmark) => landmark.kind === 'boulevard')
  assert.equal(parks.length, 8)
  for (const park of parks) {
    assert.equal(park.side, 'right', park.id)
    assert.ok(park.s > 4100 && park.s < 5750, `${park.id} à s ${park.s}`)
    // L'esplanade va jusqu'à la rive : le fond de l'emprise est à moins de 30 m du quai (150 m de l'axe).
    const back = decor.nearest(park.x, park.z, 2000) + park.depth / 2
    assert.ok(back > 115 && back < 160, `${park.id} : fond à ${back.toFixed(0)} m de l'axe`)
  }
  const buildings = decor.city.filter((building) => !building.landmark)
  for (const park of parks) assert.equal(buildings.filter((building) => rectsOverlap(building, park, 0)).length, 0, park.id)
})

test('Maison du gouvernement à gauche du départ, Flame Towers au loin à droite de s 3722', () => {
  const house = byId['maison-gouvernement']
  assert.equal(house.side, 'left')
  assert.ok(Math.abs(house.s - 177) <= 50, `s ${house.s}`)
  const centre = decor.nearest(house.x, house.z, 2000)
  assert.ok(centre > 90 && centre < 150, `centre à ${centre.toFixed(0)} m (OSM : façade à 101 m)`)
  const flames = byId['flame-towers']
  assert.equal(flames.side, 'right')
  const far = decor.nearest(flames.x, flames.z, 2000)
  assert.ok(far > 560 && far < 700, `Flame Towers à ${far.toFixed(0)} m (OSM : 626 m)`)
})

test('la ville garde ses immeubles, à sa hauteur, et aucun ne chevauche un repère', () => {
  const buildings = decor.city.filter((building) => !building.landmark)
  assert.ok(buildings.length > 300, `${buildings.length} immeubles`)
  assert.ok(buildings.every((building) => building.floors <= bakou.palette.tallest))
  for (const landmark of decor.scenery.landmarks) {
    assert.equal(buildings.filter((building) => rectsOverlap(building, landmark, 0)).length, 0, landmark.id)
  }
})
