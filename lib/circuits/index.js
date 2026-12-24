// Registre des 24 circuits de la saison : un fichier par circuit (lib/circuits/<slug>.js), dans l'ordre du calendrier.
// Ce fichier ne change pas quand on travaille le décor d'un circuit : l'agent de ce circuit ne touche que ses propres
// fichiers (docs/CIRCUITS.md). Module pur, testé par tests/circuits-registry.test.js.
//
// Un circuit : { key, slug, name, country, setting, live, palette, landmarks, sources }. Voir lib/circuits/monaco.js
// (le décor le plus complet) et lib/circuits/melbourne.js (un circuit pas encore commencé).

import melbourne from './melbourne.js'
import shanghai from './shanghai.js'
import suzuka from './suzuka.js'
import sakhir from './sakhir.js'
import djeddah from './djeddah.js'
import miami from './miami.js'
import imola from './imola.js'
import monaco from './monaco.js'
import barcelone from './barcelone.js'
import montreal from './montreal.js'
import spielberg from './spielberg.js'
import silverstone from './silverstone.js'
import spa from './spa.js'
import hongrie from './hongrie.js'
import zandvoort from './zandvoort.js'
import monza from './monza.js'
import bakou from './bakou.js'
import singapour from './singapour.js'
import austin from './austin.js'
import mexico from './mexico.js'
import interlagos from './interlagos.js'
import lasVegas from './las-vegas.js'
import lusail from './lusail.js'
import abouDhabi from './abou-dhabi.js'

export const CIRCUITS = [
  melbourne, shanghai, suzuka, sakhir, djeddah, miami, imola, monaco, barcelone, montreal, spielberg, silverstone,
  spa, hongrie, zandvoort, monza, bakou, singapour, austin, mexico, interlagos, lasVegas, lusail, abouDhabi,
]

const BY_KEY = new Map(CIRCUITS.map((circuit) => [circuit.key, circuit]))
const BY_SLUG = new Map(CIRCUITS.map((circuit) => [circuit.slug, circuit]))

// Circuit d'un numéro OpenF1 (`track.key`), ou null (circuit fictif, numéro inconnu).
export const circuitByKey = (key) => BY_KEY.get(String(key)) ?? null
export const circuitBySlug = (slug) => BY_SLUG.get(String(slug)) ?? null
