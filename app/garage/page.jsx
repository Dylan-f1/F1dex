import { Suspense } from 'react'
import CarViewer from '@/components/CarViewer'
import GarageHeader from '@/components/GarageHeader'
import { getCalendar, getTeams } from '@/lib/openf1'

export const metadata = {
  title: 'Garage — SpeedTrack Paddock',
  description: 'Une monoplace de F1 en 3D, aux couleurs de chaque écurie de la saison.',
}

const PAGE_PADDING = 'mx-auto max-w-[1380px] px-[clamp(12px,3vw,40px)] pb-[72px]'

export default function GaragePage() {
  return (
    <main id="contenu" tabIndex={-1} className={`${PAGE_PADDING} focus:outline-none`}>
      {/* Sans les chiffres d'abord : ils viennent d'OpenF1 (ou de la copie de secours), sans bloquer la page. */}
      <Suspense fallback={<GarageHeader />}>
        <Header />
      </Suspense>
      <Suspense fallback={<p className="mt-8 text-mute">Chargement des écuries…</p>}>
        <Viewer />
      </Suspense>
    </main>
  )
}

async function Header() {
  let teams
  let circuits
  try {
    teams = (await getTeams()).length
  } catch {
    // liste illisible : le chiffre n'est pas affiché
  }
  try {
    circuits = (await getCalendar()).length
  } catch {
    // idem
  }
  return <GarageHeader teams={teams} circuits={circuits} />
}

async function Viewer() {
  let teams = []
  try {
    teams = await getTeams()
  } catch {
    // OpenF1 indisponible : la voiture reste visible, aux couleurs neutres.
  }
  // Les circuits de la saison, pour la conduite : sans calendrier on garde seulement le circuit fictif.
  let circuits = []
  try {
    const calendar = await getCalendar()
    circuits = calendar.map((race) => ({ key: String(race.circuitKey), name: race.circuit, country: race.country }))
  } catch {
    // OpenF1 indisponible : pas de choix de circuit.
  }
  return <CarViewer teams={teams} circuits={circuits} />
}
