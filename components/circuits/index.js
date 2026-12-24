// Registre des dessins propres à chaque circuit (components/circuits/<slug>.js). Ce fichier ne change pas quand on
// travaille le décor d'un circuit (docs/CIRCUITS.md). Chaque fichier exporte `builders(kit)`, qui renvoie un dessin par
// `kind` de repère ; components/drive-landmarks.js n'utilise que ceux du circuit affiché.

import { circuitByKey } from '@/lib/circuits'
import melbourne from './melbourne'
import shanghai from './shanghai'
import suzuka from './suzuka'
import sakhir from './sakhir'
import djeddah from './djeddah'
import miami from './miami'
import imola from './imola'
import monaco from './monaco'
import barcelone from './barcelone'
import montreal from './montreal'
import spielberg from './spielberg'
import silverstone from './silverstone'
import spa from './spa'
import hongrie from './hongrie'
import zandvoort from './zandvoort'
import monza from './monza'
import bakou from './bakou'
import singapour from './singapour'
import austin from './austin'
import mexico from './mexico'
import interlagos from './interlagos'
import lasVegas from './las-vegas'
import lusail from './lusail'
import abouDhabi from './abou-dhabi'

export const BUILDERS = {
  melbourne, shanghai, suzuka, sakhir, djeddah, miami, imola, monaco, barcelone, montreal, spielberg, silverstone,
  spa, hongrie, zandvoort, monza, bakou, singapour, austin, mexico, interlagos, 'las-vegas': lasVegas, lusail, 'abou-dhabi': abouDhabi,
}

const none = () => ({})

// Fabrique des dessins du circuit `key` (numéro OpenF1) ; aucun dessin pour le circuit fictif.
export const buildersOf = (key) => BUILDERS[circuitByKey(key)?.slug] ?? none
