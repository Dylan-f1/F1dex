// Décor de Monaco figé (2026-12-14, découpage par circuit) : les agents de vague travaillent chacun sur leur circuit et
// ne doivent rien changer à Monaco. Valeurs relevées sur le commit af96d6c, avant le découpage : un écart ici veut
// dire que le décor de Monaco a bougé. Si un changement de Monaco est voulu (validé par Dylan), on relève les
// nouvelles valeurs et on le note dans docs/DECISIONS.md.
// 2026-12-15 (retours 1.4 et 1.5 de Dylan) : garages plus étroits avec un espace derrière la barrière, et un écran sur le
// toit des stands (`screen: true`). Immeubles, repères, pubs, tribunes et voitures du Casino : inchangés.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { buildCircuitTrack } from '../lib/car-drive.js'
import { getScenery } from '../lib/circuit-scenery.js'
import { RELIEF } from '../lib/relief-data.js'
import { buildTrack } from '../lib/track.js'

const circuits = JSON.parse(readFileSync(new URL('./fixtures/circuits.json', import.meta.url), 'utf8'))
const monaco = buildCircuitTrack(buildTrack(circuits.monaco).points, { key: '22', relief: RELIEF['22'] })
const scenery = getScenery(monaco)
const cm = (value) => Math.round(value * 100)
const angle = (value) => Math.round(value * 1e4)
const digest = (rows) => createHash('sha256').update(rows.map((row) => row.join(',')).join(';')).digest('hex').slice(0, 16)

test('Monaco : nombre d’immeubles, de repères, de pubs, de tribunes et de panneaux de freinage', () => {
  assert.deepEqual(
    {
      city: scenery.city.length,
      landmarks: scenery.landmarks.length,
      ads: scenery.ads.length,
      stands: scenery.stands.length,
      boards: scenery.boards.length,
      trees: scenery.trees.length,
      banners: scenery.adBanners?.length ?? 0,
      bridge: Boolean(scenery.adBridge),
      screen: Boolean(scenery.adScreen),
    },
    FROZEN.counts,
  )
})

test('Monaco : chaque repère à sa place, au centimètre', () => {
  const found = scenery.landmarks.map((landmark) => [landmark.id, landmark.kind, landmark.side, cm(landmark.x), cm(landmark.z), angle(landmark.rotation), cm(landmark.length), cm(landmark.depth), landmark.floors])
  assert.deepEqual(found, FROZEN.landmarks)
  const casino = scenery.landmarks.find((landmark) => landmark.kind === 'casino')
  assert.equal(digest(casino.cars.map((car) => [cm(car.x), cm(car.z), angle(car.rotation)])), FROZEN.cars)
})

test('Monaco : immeubles, pubs, tribunes et stands inchangés (empreinte des emprises au centimètre)', () => {
  const rect = (r) => [cm(r.x), cm(r.z), angle(r.rotation), cm(r.length), cm(r.depth)]
  assert.equal(digest(scenery.city.map((b) => [...rect(b), b.floors, b.row, b.side, b.seed ?? 0, b.id ?? ''])), FROZEN.city, 'immeubles')
  assert.equal(digest(scenery.ads.map((ad) => [...rect(ad), ad.side, cm(ad.s), ad.slot])), FROZEN.ads, 'pubs')
  assert.equal(digest(scenery.stands.map(rect)), FROZEN.stands, 'tribunes')
  assert.equal(digest((scenery.pit?.blocks ?? []).map(rect)), FROZEN.pit, 'garages')
})

const FROZEN = {
  counts: { city: 377, landmarks: 9, ads: 7, stands: 4, boards: 6, trees: 0, banners: 3, bridge: true, screen: true },
  landmarks: [
    ['jardin-casino', 'roundgarden', 'right', 29645, -6725, 7932, 4000, 3000, 0],
    ['casino', 'casino', 'right', 33136, -3288, 7932, 9600, 5000, 6],
    ['cafe-de-paris', 'cafe', 'left', 33571, -15170, 31928, 6200, 4600, 3],
    ['jardins', 'garden', 'right', 39543, -8858, 1816, 5800, 3400, 0],
    ['fontaine-casino', 'fountain', 'left', 27823, -12309, 35385, 1200, 1200, 0],
    ['hotel-de-paris', 'grandhotel', 'left', 22966, -8810, 43983, 6400, 3600, 9],
    ['piscine', 'pool', 'right', -42472, -1825, -21830, 4600, 3600, 0],
    ['hotel-tunnel', 'hotel', 'over', 43999, 7434, -26527, 7000, 3400, 7],
    ['hotel-epingle', 'hotel', 'right', 44888, 1193, -5863, 5600, 2800, 7],
  ],
  cars: 'ba99d99de58f879a',
  city: '701181f86b579346',
  ads: '268e2d8313d9b5e1',
  stands: '0f6cf8908d69c8dc',
  pit: 'bb8797bd393205a1', // 2026-12-15 : garages de 6,7 m de profondeur, face arrière à 3,5 m (retour 1.5 ; avant : b2cda5666822133c)
}
