// Préférence « son du moteur » (activé par défaut), mémorisée dans le navigateur.
import { storedSwitch } from './stored-switch.js'

const sound = storedSwitch('f1dex.sound', true) // même préfixe que les favoris et les meilleurs tours

export const readSound = sound.read
export const writeSound = sound.write
export const subscribeSound = sound.subscribe
