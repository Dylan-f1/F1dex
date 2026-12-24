// Modèles Sculta (public/models/*.glb, sources scripts/models/*.sculta) : présents, dans le budget de Dylan (12 pièces, 15 000
// triangles, 800 Ko), sans image ni Draco, aux cotes du jeu. Les fichiers sont lus sans three.js.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { getScenery } from '../lib/circuit-scenery.js'
import { circuitBySlug } from '../lib/circuits/index.js'
import { playerGarage } from '../lib/pit-garage.js'
import { MONACO_PIT } from '../lib/pit-lane.js'
import { loadCircuit, withDecor } from './helpers/circuit.js'

const path = (name) => new URL(`../${name}`, import.meta.url)
const source = (name) => readFileSync(path(name), 'utf8')

// { size, json, parts: { matière: { triangles, min, max } } }, repère three.js (y en haut, -z vers la piste ou la voie).
function readModel(name) {
  const bytes = readFileSync(path(`public/models/${name}.glb`))
  const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  const parts = {}
  for (const node of json.nodes) {
    if (node.mesh === undefined) continue
    assert.ok(!node.translation && !node.rotation && !node.scale && !node.matrix, `${name} : ${node.name} est déplacée par son nœud`)
    for (const primitive of json.meshes[node.mesh].primitives) {
      const position = json.accessors[primitive.attributes.POSITION]
      const count = primitive.indices === undefined ? position.count : json.accessors[primitive.indices].count
      parts[json.materials[primitive.material].name] = { triangles: count / 3, min: position.min, max: position.max }
    }
  }
  return { size: bytes.length, json, parts }
}
const bounds = (parts) => {
  const all = Object.values(parts)
  return { min: [0, 1, 2].map((k) => Math.min(...all.map((p) => p.min[k]))), max: [0, 1, 2].map((k) => Math.max(...all.map((p) => p.max[k]))) }
}
const MODELS = { 'singapour-flyer': 'singapore-flyer', 'monaco-stands-bloc': 'stands-monaco-bloc', 'las-vegas-sphere': 'las-vegas-sphere', 'bakou-remparts': 'bakou-remparts' }

for (const [name, script] of Object.entries(MODELS)) {
  test(`${name} : source présente, budget tenu, une pièce par matière, ni image ni Draco`, () => {
    assert.ok(existsSync(path(`scripts/models/${script}.sculta`)))
    const { size, json, parts } = readModel(name)
    const triangles = Object.values(parts).reduce((sum, part) => sum + part.triangles, 0)
    assert.ok(json.nodes.filter((node) => node.mesh !== undefined).length <= 12)
    assert.equal(Object.keys(parts).length, json.nodes.filter((node) => node.mesh !== undefined).length)
    assert.ok(triangles <= 15000, `${triangles} triangles`)
    assert.ok(size <= 800 * 1024, `${size} octets`)
    assert.ok(!json.images && !json.extensionsRequired)
  })
}

test('Flyer : terminal dans l’emprise, pied à 0, moyeu à 90 m, la capsule du bas ne traverse pas le sol', () => {
  const spot = withDecor('singapour', () => getScenery(loadCircuit('singapour')).landmarks.find((landmark) => landmark.id === 'flyer'))
  assert.deepEqual([spot.length, spot.depth], [90, 40]) // l'emprise solide n'a pas changé
  const { parts } = readModel('singapour-flyer')
  const { terminal, acier, capsule } = parts
  assert.equal(terminal.min[1], 0)
  assert.ok(terminal.max[0] <= spot.length / 2 + 0.2 && terminal.max[2] <= spot.depth / 2 + 0.2)
  assert.ok(Math.abs((capsule.min[1] + capsule.max[1]) / 2 - 90) < 0.01 && capsule.min[1] > 0)
  assert.ok(acier.max[1] < 171)
  // Fosse du toit (12 m) : assez longue pour les capsules voisines de celle du bas (28 capsules, cerclages de 2,12 m).
  const pit = Number(source('scripts/models/singapore-flyer.sculta').match(/cut\(box\((\d+), 11, 4/)[1]) / 2
  for (let k = 0; k < 28; k += 1) {
    const angle = (k / 28) * Math.PI * 2
    const [x, y] = [78.4 * Math.sin(angle), 90 - 78.4 * Math.cos(angle)]
    if (y - 2.12 < 12) assert.ok(Math.abs(x) + Math.sqrt(2.12 ** 2 - Math.max(0, y - 12) ** 2) < pit, `capsule ${k}`)
  }
})

test('bloc de garages : cotes du jeu, dos plat sous le dos décoré, portes vers la voie (-z), fondations', () => {
  const { parts } = readModel('monaco-stands-bloc')
  const { dims } = MONACO_PIT
  const half = dims.garageDepth / 2
  const { min, max } = bounds(parts)
  assert.ok(max[2] <= half + 0.001, 'le dos dépasse sous la façade décorée')
  assert.ok(min[2] >= -half - 0.1, 'la façade avance sur la voie')
  assert.ok(max[0] <= 7.55 && min[0] >= -7.55)
  assert.ok(min[1] <= -2.5)
  assert.ok(parts.sombre.min[2] < 0 && parts.lame.min[2] < -2.9, 'les portes sont du côté de la voie')
  // Au niveau des voitures, rien ne sort de l'emprise du bâtiment.
  for (const name of ['beton', 'metal', 'lame']) assert.ok(parts[name].min[2] >= -half - 0.001, name)
})

test('Monaco : 13 blocs de 15 m, les deux garages du joueur dans un même bloc', () => {
  const garage = playerGarage(loadCircuit('monaco'))
  assert.equal(garage.chunks.length, 13)
  assert.equal(garage.bays.length, 39)
  assert.ok(garage.chunks.every((chunk) => chunk.size === 15))
  assert.equal(garage.bays[garage.own.first].chunk, garage.bays[garage.own.first + 1].chunk)
})

test('le bloc ne sert qu’à Monaco : aucun autre circuit n’a de garages en blocs', () => {
  for (const file of readdirSync(path('lib/circuits')).filter((name) => name !== 'index.js' && name !== 'monaco.js')) {
    const slug = file.replace('.js', '')
    withDecor(slug, () => assert.equal(getScenery(loadCircuit(slug)).pit?.blocks, undefined, slug))
  }
  assert.match(source('components/drive-scenery.js'), /const shell = scenery\.pit\?\.blocks \? createBatch\(THREE\) : batch/)
})

test('Sphere : aux cotes du code, dans l’emprise ; la boule et son écran restent en code', () => {
  const { min, max } = bounds(readModel('las-vegas-sphere').parts)
  const { ball } = circuitBySlug('las-vegas').landmarks.find((landmark) => landmark.id === 'sphere')
  for (const k of [0, 2]) assert.ok(max[k] <= ball.radius && min[k] >= -ball.radius)
  assert.ok(max[1] < ball.height)
})

test('Sphere lisse avec base : le modèle n’a que les pièces de la base, et le jeu les pose toutes', () => {
  const names = Object.keys(readModel('las-vegas-sphere').parts).sort()
  assert.deepEqual(names, ['base', 'galerie', 'meneaux', 'rampe']) // pas de treillis (choix 3 B de Dylan, 2026-12-24)
  const placed = [...source('components/circuits/las-vegas.js').matchAll(/add\(\[([^\]]+)\]/g)].flatMap(([, list]) => [...list.matchAll(/'([^']+)'/g)].map(([, name]) => name))
  assert.deepEqual(placed.sort(), names)
})

test('remparts : modules de 6 m, 9 m de haut, 3 m d’épaisseur ; tour de 12,6 m', () => {
  const { parts } = readModel('bakou-remparts')
  for (const name of ['mur-a', 'mur-b']) {
    assert.ok(Math.abs(parts[name].max[0] - 3.01) < 0.001 && Math.abs(parts[name].max[1] - 9) < 0.001 && parts[name].min[1] === -1.5)
  }
  assert.ok(Math.abs(parts.tour.max[1] - 12.6) < 0.001)
  const bakou = source('components/circuits/bakou.js')
  for (const name of Object.keys(parts)) assert.ok(bakou.includes(`'${name}'`), `${name} n'est pas posée par le jeu`)
})

test('Sphere et remparts : modèle par défaut, dessin en code dans le lot de repli, plus de ?sculta=, aucun circuit passé en live', () => {
  const [vegas, bakou] = ['las-vegas', 'bakou'].map((slug) => source(`components/circuits/${slug}.js`))
  // Boule et socle en code vont dans le lot du modèle : retirés quand il arrive, gardés s'il ne charge pas.
  assert.match(vegas, /const into = sphereModel\(.+\)\.batch\r?\n/)
  assert.match(vegas, /into\.add\('lvScreen', ball/)
  assert.match(vegas, /into\.add\('paint', plinth/)
  // Côté avenue (`low`) : pas de rempart crénelé, donc pas de modules.
  assert.match(bakou, /const modules = low \? null : rampartModel\(/)
  assert.match(bakou, /if \(modules\) batch = modules\.model\.batch\r?\n/)
  for (const code of [vegas, bakou]) assert.doesNotMatch(code, /get\('sculta'\)|\?sculta=|SCULTA|LATTICE/)
  for (const slug of ['singapour', 'las-vegas', 'bakou']) assert.equal(circuitBySlug(slug).live, false)
})
