import { SEASON_YEAR } from '@/lib/constants'
import SeasonMenu from './SeasonMenu'

// En-tête de /garage (choix 1 C de Dylan, 2026-12-17) : page de titre de livret de course. Filet double au-dessus,
// légende en capitales espacées, « Garage » en grand, une phrase. Pas de bloc blanc.
// La marque « SpeedTrack Paddock » est déjà dans l'en-tête du site (layout) : elle n'est pas répétée ici.
// `teams` et `circuits` : nombres réels, absents (undefined) si la liste n'a pas pu être lue (jamais « 0 »).
//
// SAISON : Dylan veut pouvoir choisir la saison (« on devra choisir la saison »). Tant que seule 2025 existe, on
// montre 2025 seule, sans fausse option. Quand une autre saison sera branchée (voir le rapport de garage-applique : il
// faut paramétrer `getCalendar`, `getTeams`, la copie de secours et `SEASON_YEAR`), c'est ici que le choix se place,
// à l'emplacement de « Saison 2025 », et `SEASONS` (lib/dashboard.js) en donne la liste.
export default function GarageHeader({ teams, circuits }) {
  const facts = [
    teams ? `${teams} écurie${teams > 1 ? 's' : ''}` : null,
    circuits ? `${circuits} circuit${circuits > 1 ? 's' : ''}` : null,
  ].filter(Boolean)
  return (
    <header className="mt-5 flex items-end justify-between gap-4 border-t-4 border-b border-ink pb-2.5 [border-top-style:double] pt-2 compact:mt-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-2 font-mono text-[11px] tracking-[0.12em] text-mute uppercase">
          {facts.map((fact, position) => (
            <span key={fact}>
              {position > 0 && <span aria-hidden="true">· </span>}
              {fact}
            </span>
          ))}
        </p>
        <h1 className="mt-1.5 font-display text-[clamp(44px,6vw,58px)] leading-[0.95] font-extrabold uppercase compact:text-[40px]">Garage</h1>
        <p className="mt-1 text-[14px] text-mute compact:hidden">Choisis une écurie, fais tourner sa monoplace, puis prends la piste.</p>
      </div>
      <SeasonMenu selected={SEASON_YEAR} />
    </header>
  )
}
