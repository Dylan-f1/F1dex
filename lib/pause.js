// Pause et menu de pause de la conduite (choix 15 bis B de Dylan, 2026-12-18). Logique pure, sans DOM.
//
// Deux choses séparées, exprès :
//  - `paused` : le drapeau unique que le jeu lit pour se figer (le seul à couper si un jour la pause ne doit plus
//    arrêter une session à plusieurs : voir `PAUSE_POLICY.freezeOnMenu`) ;
//  - `menu` : l'écran de menu ouvert (null, 'pause', 'options', 'confirm-quit'). Ouvrir le menu ne fige le jeu que
//    parce que la règle le demande, pas parce que le menu est ouvert.
//
// « Quitter » est une action nommée, `QUIT_SESSION` : la fonction renvoie cet effet, c'est l'appelant qui quitte la
// session. Ici, la session est la conduite en solo ; rien de réseau n'est écrit.

export const PAUSE_POLICY = { freezeOnMenu: true }

export const QUIT_SESSION = 'quit-session'

// Écrans du menu. L'ordre de `PAUSE_ITEMS` est l'ordre à l'écran et au clavier.
export const MENU = { pause: 'pause', options: 'options', confirmQuit: 'confirm-quit' }
export const PAUSE_ITEMS = ['resume', 'options', 'quit']
// Écran de confirmation : « Continuer » d'abord (choix par défaut, sans risque), « Quitter » ensuite.
export const CONFIRM_ITEMS = ['continue', 'quit']

export const initialPause = () => ({ paused: false, menu: null, index: 0 })

// Le drapeau lu par le jeu.
export const isPaused = (state) => state.paused

// Une course est en cours : elle a plus d'un tour demandé, est partie (les feux sont passés) et n'est pas finie.
// Seul cas où quitter demande confirmation (le roulage libre et la course finie quittent sans question).
export function raceInProgress(hud) {
  return Boolean(hud) && hud.race.total > 0 && !hud.race.finished && hud.phase === 'racing'
}

const open = (menu, policy) => ({ paused: policy.freezeOnMenu, menu, index: 0 })
const closed = () => initialPause()
const items = (menu) => (menu === MENU.confirmQuit ? CONFIRM_ITEMS : PAUSE_ITEMS)
const clampIndex = (menu, index) => Math.max(0, Math.min(items(menu).length - 1, index))

// Applique une action. `action.type` :
//   'toggle'  : touche P ou bouton pause (ouvre ; referme depuis n'importe quel écran) ;
//   'escape'  : Échap (ouvre ; remonte d'un écran ; referme depuis le menu principal) ;
//   'move'    : `delta` -1 / +1, flèches haut et bas (sans retour à la ligne : on s'arrête aux bouts) ;
//   'pick'    : `item` ('resume', 'options', 'quit', 'continue') choisi (clic, doigt ou Entrée) ;
//   'quit'    : demande de quitter venue d'ailleurs que du menu (bouton « Quitter » du tableau de bord, du résultat) ;
//   'back'    : retour à l'écran principal depuis Options ou la confirmation ;
//   'reset'   : la session s'arrête, tout revient à zéro.
// `ctx` : { hud, policy }. Renvoie { state, effect } ; `effect` vaut QUIT_SESSION ou null.
export function pauseStep(state, action, { hud = null, policy = PAUSE_POLICY } = {}) {
  const same = { state, effect: null }
  const quit = () => (raceInProgress(hud) ? { state: open(MENU.confirmQuit, policy), effect: null } : { state: closed(), effect: QUIT_SESSION })
  switch (action.type) {
    case 'toggle':
      return { state: state.menu === null ? open(MENU.pause, policy) : closed(), effect: null }
    case 'escape':
      if (state.menu === null) return { state: open(MENU.pause, policy), effect: null }
      if (state.menu === MENU.pause) return { state: closed(), effect: null }
      return { state: open(MENU.pause, policy), effect: null }
    case 'back':
      return state.menu === null ? same : { state: open(MENU.pause, policy), effect: null }
    case 'move': {
      if (state.menu === null || state.menu === MENU.options) return same
      return { state: { ...state, index: clampIndex(state.menu, state.index + action.delta) }, effect: null }
    }
    case 'quit':
      return quit()
    case 'pick': {
      if (state.menu === null) return same
      if (action.item === 'resume' || action.item === 'continue') return { state: closed(), effect: null }
      if (action.item === 'options') return { state: open(MENU.options, policy), effect: null }
      if (action.item === 'quit') {
        // Depuis l'écran de confirmation : c'est le « oui, quitter ». Depuis le menu principal : on demande d'abord.
        if (state.menu === MENU.confirmQuit) return { state: closed(), effect: QUIT_SESSION }
        return quit()
      }
      return same
    }
    case 'reset':
      return { state: closed(), effect: null }
    default:
      return same
  }
}
