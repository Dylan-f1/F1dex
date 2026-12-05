// Préférence « trajectoire affichée » (masquée par défaut), mémorisée dans le navigateur.
import { storedSwitch } from './stored-switch.js'

const line = storedSwitch('f1dex.line', false)

export const readLine = line.read
export const writeLine = line.write
export const subscribeLine = line.subscribe
