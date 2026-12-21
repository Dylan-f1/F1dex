import { Kbd, Slant } from './gauges'

// Aide de la conduite (choix 15 A de Dylan, 2026-12-17) : trois groupes de touches en capsules, puis les limites du
// décor repliées. Même information que l'ancien paragraphe unique, rien de retiré.

const NOTES = [
  'Vibreurs, gravier (il freine fort), murs de pneus (ils te remettent sur la piste), tribunes, voie et bâtiment des stands, panneaux de freinage et arbres sont placés d’après la forme du tracé, pas d’après le vrai circuit.',
  'Secteurs : trois tiers égaux du tour, pas les secteurs officiels. Départ approximatif.',
  'Relief : altitude mesurée par OpenF1 sur les vrais circuits, inventée sur le circuit fictif ; lissée et sans dévers.',
  'Trajectoire : calculée d’après la forme du tracé, pas celle d’un vrai pilote ; sans les freinages ; absente dans la voie des stands.',
  'Son du moteur synthétisé (sur iPhone, le mode silencieux le coupe sans doute aussi). Le braquage des roues avant est amplifié à l’écran pour rester visible.',
]

export default function DriveHelp() {
  return (
    <div className="mt-3 max-w-[70ch] text-[14px]">
      <div className="flex flex-wrap items-start gap-x-[22px] gap-y-2">
        <div className="min-w-[230px]">
          <Slant small className="mb-1.5">
            Piloter
          </Slant>
          <div className="leading-[2]">
            <Kbd>←</Kbd>
            <Kbd>→</Kbd> ou <Kbd>Q</Kbd>
            <Kbd>D</Kbd> tourner
            <br />
            <Kbd>↑</Kbd> ou <Kbd>Z</Kbd> gaz
            <br />
            <Kbd>↓</Kbd>
            <Kbd>S</Kbd>
            <Kbd>Espace</Kbd> freiner
            <br />
            <Kbd>R</Kbd> revenir sur la piste
          </div>
        </div>
        <div className="min-w-[200px]">
          <Slant small className="mb-1.5">
            Affichage
          </Slant>
          <div className="leading-[2]">
            <Kbd>F</Kbd> plein écran
            <br />
            <Kbd>V</Kbd> son
            <br />
            <Kbd>T</Kbd> trajectoire
            <br />
            <Kbd>P</Kbd> ou <Kbd>Échap</Kbd> pause
          </div>
        </div>
      </div>
      <Slant small className="mt-2.5 mb-1.5">
        Stands
      </Slant>
      <p>
        Prends la route d’entrée : <b>80 km/h</b> au plus, la voiture s’arrête seule au box et change les pneus. Avant l’arrêt, choisis la gomme :{' '}
        <Kbd>H</Kbd> dur, <Kbd>M</Kbd> medium, <Kbd>S</Kbd> tendre (ailleurs, S freine), ou touche le panneau des pneus. Le tendre accroche le plus et s’use le plus vite, le dur l’inverse. L’usure est accélérée pour une course courte ; l’herbe et le gravier abîment les pneus bien plus vite. <b>Tour supprimé</b> si les quatre roues sortent de la piste.
      </p>
      <details className="group mt-2.5 text-mute">
        <summary className="cursor-pointer touch-manipulation text-ink pointer-coarse:min-h-11 pointer-coarse:py-3 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-fastest">
          À savoir : ce qui est approché ({NOTES.length})
        </summary>
        <ul className="mt-1.5 list-disc pl-[1.2em]">
          {NOTES.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </details>
      <p className="mt-2 text-mute">Sur écran tactile : joystick à gauche pour tourner, frein et gaz à droite, bouton pause en haut.</p>
    </div>
  )
}
