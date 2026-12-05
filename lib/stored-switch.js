// Réglage à deux positions mémorisé dans le navigateur. Le stockage peut être indisponible (navigation privée,
// politique du navigateur) : le choix reste alors valable le temps de la visite.

export function storedSwitch(key, byDefault) {
  let current = null
  const listeners = new Set()
  return {
    read() {
      if (current === null) {
        try {
          const stored = globalThis.localStorage?.getItem(key)
          current = byDefault ? stored !== 'off' : stored === 'on'
        } catch {
          current = byDefault
        }
      }
      return current
    },
    write(on) {
      current = on
      try {
        globalThis.localStorage?.setItem(key, on ? 'on' : 'off')
      } catch {
        // choix gardé en mémoire seulement
      }
      for (const notify of listeners) notify()
    },
    subscribe(notify) {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
  }
}
