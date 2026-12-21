'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { buildCircuitTrack } from '@/lib/car-drive'
import { CAMERA_VIEWS } from '@/lib/car-camera'
import { TYRES } from '@/lib/constants'
import { countryNameFr } from '@/lib/format'
import { liveryFor } from '@/lib/liveries'
import { readLine, subscribeLine, writeLine } from '@/lib/line-preference'
import { initialPause, isPaused, pauseStep, QUIT_SESSION } from '@/lib/pause'
import { readSound, subscribeSound, writeSound } from '@/lib/sound-preference'
import { COMPOUND_IDS, DEFAULT_COMPOUND } from '@/lib/tyres'
import DriveHud from './DriveHud'
import DriveHelp from './DriveHelp'
import { FrameDisc, ICONS } from './FrameButtons'
import PauseMenu from './PauseMenu'
import TeamPicker from './TeamPicker'
import { FOCUS, TOUCH } from './ui-classes'
import { ErrorBoard, ErrorLine, LoadingBoard, WaitLine } from './Notice'
import { useCarScene } from './use-car-scene'

const NEUTRAL_TEAM = { name: 'Couleurs neutres', colour: '#9aa5b5', drivers: [] }
const BUTTON_CLASS = `border border-line bg-bg px-3 py-1.5 text-ink hover:border-mute active:border-ink active:bg-ink active:text-bg ${TOUCH} ${FOCUS} aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg`
const SELECT_CLASS = `max-w-full min-w-0 border border-line bg-bg px-2 py-1.5 text-[15px] text-ink normal-case pointer-coarse:min-h-11 pointer-coarse:text-[16px] ${FOCUS}`

// Requête média suivie par React : [abonnement, lecture, valeur supposée côté serveur].
function mediaStore(query, onServer) {
  const subscribe = (notify) => {
    const list = window.matchMedia(query)
    list.addEventListener('change', notify)
    return () => list.removeEventListener('change', notify)
  }
  return [subscribe, () => window.matchMedia(query).matches, () => onServer]
}
// Côté serveur on suppose « mouvement réduit » : la rotation ne démarre jamais sans que le navigateur l'ait permis.
const REDUCED_MOTION = mediaStore('(prefers-reduced-motion: reduce)', true)
// Téléphone : écran tactile dont le petit côté fait moins de 600 px, en portrait comme en paysage.
const PHONE = mediaStore('(pointer: coarse) and (max-width: 599px), (pointer: coarse) and (max-height: 599px)', false)
const readSoundOnServer = () => true
const readLineOnServer = () => false

// Plein écran : l'API du navigateur quand elle existe, sinon (iPhone) un « plein cadre » qui couvre la page.
const fullscreenElement = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null
const exitNativeFullscreen = () =>
  (document.exitFullscreen ?? document.webkitExitFullscreen)?.call(document)?.catch?.(() => {})

const ASSIST_CHOICES = [
  { id: 'high', short: 'Fortes', label: 'Fortes (stable)', hint: 'Voiture très stable : peu de glisse, le tour reste facile. Elle pardonne les coups de volant brusques.' },
  { id: 'normal', short: 'Normales', label: 'Normales', hint: 'Plus vive : elle exploite plus d’adhérence et peut glisser si on pousse, l’aide rattrape les petites erreurs.' },
  { id: 'off', short: 'Aucune', label: 'Aucune (sportif)', hint: 'Sans aide à la stabilité ni anti-patinage : on exploite le maximum d’adhérence, elle glisse dès qu’on dépasse la limite. Pour tester.' },
]

// Longueur de la course en tours ; 0 : roulage libre, sans drapeau à damier.
const RACE_LENGTHS = [0, 3, 5, 10, 20]
const DEFAULT_LAPS = 5
const raceLabel = (count) => (count ? `${count} tours` : 'Roulage libre')

export default function CarViewer({ teams, circuits = [] }) {
  const [teamName, setTeamName] = useState(teams[0]?.name)
  const [rotationChoice, setRotationChoice] = useState(null)
  const [activeView, setActiveView] = useState(null) // dernière vue choisie à la main ; vide quand la rotation reprend
  const prefersReducedMotion = useSyncExternalStore(...REDUCED_MOTION)
  const isPhone = useSyncExternalStore(...PHONE)
  const [settingsOpen, setSettingsOpen] = useState(false) // téléphone et tablette : réglages de conduite repliés
  const team = teams.find((candidate) => candidate.name === teamName) ?? teams[0] ?? NEUTRAL_TEAM
  const autoRotate = rotationChoice ?? !prefersReducedMotion
  const livery = useMemo(() => liveryFor(team), [team])
  const soundOn = useSyncExternalStore(subscribeSound, readSound, readSoundOnServer)
  const lineOn = useSyncExternalStore(subscribeLine, readLine, readLineOnServer)

  // Circuit : '' = circuit fictif. Les tracés sont chargés à la demande (une fois chacun) ; la voiture ne change
  // de piste qu'une fois le nouveau tracé arrivé, pour ne pas redémarrer deux fois.
  const [circuitKey, setCircuitKey] = useState('')
  const [activeKey, setActiveKey] = useState('')
  const [loaded, setLoaded] = useState({})
  const [assist, setAssist] = useState('high')
  const [raceLaps, setRaceLaps] = useState(DEFAULT_LAPS)
  const [compound, setCompound] = useState(DEFAULT_COMPOUND)
  const race = useMemo(() => ({ laps: raceLaps, compound }), [raceLaps, compound])
  const road = activeKey ? (loaded[activeKey]?.road ?? null) : null
  const activeCircuit = activeKey ? circuits.find((circuit) => circuit.key === activeKey) : null
  const circuitFailed = circuitKey !== '' && loaded[circuitKey]?.failed === true
  const circuitLoading = circuitKey !== activeKey && !circuitFailed

  useEffect(() => {
    if (!circuitKey || loaded[circuitKey]) return undefined
    const controller = new AbortController()
    // `v=2` : la réponse contient le relief ; une ancienne réponse gardée par le navigateur ne doit pas resservir.
    fetch(`/api/circuit/${circuitKey}?v=2`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data) => {
        const built = buildCircuitTrack(data.points, { key: circuitKey, relief: data.relief })
        if (!built) throw new Error('tracé inutilisable')
        setLoaded((previous) => ({ ...previous, [circuitKey]: { road: built } }))
        setActiveKey(circuitKey)
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        setLoaded((previous) => ({ ...previous, [circuitKey]: { failed: true } }))
      })
    return () => controller.abort()
  }, [circuitKey, loaded])

  const frameRef = useRef(null)
  const [nativeFullscreen, setNativeFullscreen] = useState(false)
  // Plein cadre (sans API) : 'manual' (bouton) ou 'drive' (ouvert par « Conduire » sur téléphone, finit avec elle).
  const [pseudo, setPseudo] = useState(null)
  const autoFullscreenRef = useRef(false) // plein écran du navigateur ouvert par « Conduire »

  const {
    containerRef,
    status,
    source,
    driving,
    hud,
    startDriving,
    stopDriving,
    restartDriving,
    setNextTyre,
    toggleTyreMenu,
    setTouch,
    goToView,
    setFrozen,
  } = useCarScene({
    livery,
    team,
    autoRotate,
    road,
    assist,
    sound: soundOn,
    line: lineOn,
    race,
    onPauseKey: () => act({ type: 'escape' }),
  })
  const pseudoFullscreen = pseudo === 'manual' || (pseudo === 'drive' && driving)
  const isFullscreen = nativeFullscreen || pseudoFullscreen

  // Pause (lib/pause.js) : `pause.paused` est le drapeau unique que lit le jeu, `pause.menu` l'écran de menu ouvert.
  // Tout passe par `act` : une action entre, un nouvel état sort, et au plus un effet nommé (QUIT_SESSION).
  const [pause, setPause] = useState(initialPause)
  const pauseRef = useRef(pause)
  const hudRef = useRef(hud)
  useEffect(() => {
    hudRef.current = hud
  })
  function act(action) {
    const { state, effect } = pauseStep(pauseRef.current, action, { hud: hudRef.current })
    pauseRef.current = state
    setPause(state)
    setFrozen(isPaused(state))
    if (effect === QUIT_SESSION) quitSession()
  }
  // « Quitter la session » : en solo, c'est arrêter la conduite. Un jour à plusieurs, ce sera quitter la partie.
  function quitSession() {
    stopDriving()
  }

  function pickCircuit(event) {
    const value = event.target.value
    // Les flèches pilotent la voiture : la liste ne doit pas garder le focus (elle changerait de circuit en roulant).
    event.target.blur()
    setCircuitKey(value)
    if (value === '' || loaded[value]?.road) setActiveKey(value)
  }

  function pickAssist(event) {
    setAssist(event.target.value)
    event.target.blur() // même raison que pour le circuit : les flèches pilotent la voiture
  }

  function pickRaceLaps(event) {
    setRaceLaps(Number(event.target.value))
    event.target.blur()
  }

  function pickCompound(event) {
    setCompound(event.target.value)
    event.target.blur()
  }

  useEffect(() => {
    const onChange = () => {
      const active = fullscreenElement() === frameRef.current && frameRef.current !== null
      setNativeFullscreen(active)
      if (!active) {
        autoFullscreenRef.current = false
        try {
          screen.orientation?.unlock?.()
        } catch {
          // pas de verrouillage d'orientation sur cet appareil
        }
      }
    }
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])

  async function enterFullscreen(origin) {
    const frame = frameRef.current
    if (!frame) return
    const request = frame.requestFullscreen ?? frame.webkitRequestFullscreen
    if (!request) {
      setPseudo(origin)
      return
    }
    try {
      await request.call(frame)
      // Sur téléphone, le paysage est le bon sens pour conduire : on le demande, sans insister s'il est refusé.
      await screen.orientation?.lock?.('landscape')
    } catch {
      if (!fullscreenElement()) setPseudo(origin)
    }
  }

  async function toggleFullscreen() {
    if (pseudoFullscreen) setPseudo(null)
    else if (fullscreenElement()) await exitNativeFullscreen()
    else await enterFullscreen('manual')
  }

  // Conduite finie (« Quitter » du tableau de bord ou du menu de pause) : on referme le plein écran qu'elle avait ouvert.
  useEffect(() => {
    if (driving || !autoFullscreenRef.current) return
    autoFullscreenRef.current = false
    if (fullscreenElement()) exitNativeFullscreen()
  }, [driving])

  // Pendant la conduite : F pour (dé)passer en plein écran, V pour couper ou remettre le son, T pour la trajectoire.
  // Échap ouvre la pause (menu fermé) ; hors conduite, il quitte le plein cadre (sans API).
  const toggleFullscreenRef = useRef(toggleFullscreen)
  const actRef = useRef(act)
  useEffect(() => {
    toggleFullscreenRef.current = toggleFullscreen
    actRef.current = act
  })
  useEffect(() => {
    function onKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
      if (event.code === 'KeyF' && driving) {
        event.preventDefault()
        toggleFullscreenRef.current()
      } else if (driving && event.key?.toLowerCase() === 'v') {
        // `key` et non `code` : la lettre, quelle que soit sa place sur le clavier.
        event.preventDefault()
        writeSound(!readSound())
      } else if (driving && event.key?.toLowerCase() === 't') {
        event.preventDefault()
        writeLine(!readLine())
      } else if (driving && event.key?.toLowerCase() === 'p') {
        // P : pause, en plus d'Échap (en plein écran du navigateur, Échap sert d'abord à en sortir).
        event.preventDefault()
        actRef.current({ type: 'toggle' })
      } else if (event.code === 'Escape') {
        if (driving && pauseRef.current.menu !== null) {
          // Menu ouvert : Échap remonte d'un écran ou referme. La conduite ne voit pas la touche.
          event.preventDefault()
          event.stopImmediatePropagation()
          actRef.current({ type: 'escape' })
        } else if (!driving && pseudoFullscreen) setPseudo(null)
        // Menu fermé en conduite : c'est la conduite qui reçoit Échap et ouvre le menu (voir `onPauseKey`).
      }
    }
    // Phase de capture : avec le menu ouvert, Échap doit être pris ici avant la conduite (qui ouvrirait le menu une
    // seconde fois) ; la sortie de la conduite re-rend le composant et retirerait cet écouteur avant qu'il soit appelé.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [driving, pseudoFullscreen])

  // Le plein cadre fige le défilement de la page.
  useEffect(() => {
    if (!pseudoFullscreen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [pseudoFullscreen])

  function toggleDriving() {
    if (driving) {
      // Quitter pendant une course demande confirmation (menu de pause) ; hors course, on quitte tout de suite.
      act({ type: 'quit' })
      return
    }
    // La rotation automatique n'a pas de sens au volant, et reprendrait au retour au showroom.
    setRotationChoice(false)
    act({ type: 'reset' })
    startDriving()
    setPseudo((current) => (current === 'drive' ? null : current))
    if (isFullscreen) return
    if (isPhone) {
      // Sur téléphone la conduite prend tout l'écran. Appel direct pendant le geste : le navigateur l'exige.
      autoFullscreenRef.current = true
      enterFullscreen('drive')
      return
    }
    // Le cadre grandit en conduite et ne défile pas au doigt : on le ramène entièrement à l'écran (sans animation).
    requestAnimationFrame(() => containerRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }))
  }

  function pickView(view) {
    // Une vue choisie à la main arrête la rotation automatique : sinon elle l'emporterait aussitôt.
    setRotationChoice(false)
    setActiveView(view.id)
    goToView(view.position)
  }

  function toggleRotation() {
    // La rotation reprend : plus aucune vue n'est « la vue choisie ».
    if (!autoRotate) setActiveView(null)
    setRotationChoice(!autoRotate)
  }

  const assistChoice = ASSIST_CHOICES.find((choice) => choice.id === assist) ?? ASSIST_CHOICES[0]
  const driveDisabled = status !== 'ready' || (circuitLoading && !driving)
  // Pourquoi un tracé manque ou fait attendre le bouton « Conduire ».
  const circuitNotice = (
    <>
      {circuits.length === 0 && <ErrorLine className="mt-1">Circuits indisponibles pour le moment (calendrier injoignable) : seul le circuit fictif est proposé.</ErrorLine>}
      {circuitLoading ? (
        <WaitLine className="mt-1">Chargement du tracé</WaitLine>
      ) : (
        circuitFailed && <ErrorLine className="mt-1">Tracé indisponible pour le moment : on reste sur la piste précédente.</ErrorLine>
      )}
    </>
  )

  return (
    <div className="mt-7 compact:mt-3">
      <section aria-label="Visionneuse 3D" className="min-w-0">
        <div ref={frameRef} className={`overflow-hidden bg-track ${pseudoFullscreen ? 'fixed inset-0 z-50' : 'relative'}`}>
          <div
            ref={containerRef}
            role="img"
            aria-label={
              driving
                ? `Conduite de la monoplace ${team.name} sur ${activeCircuit ? `le circuit ${activeCircuit.name}` : 'une piste fictive'}. Flèches ou Z Q S D pour piloter, S, flèche du bas ou Espace pour freiner, H, M ou S pour choisir les pneus dans la voie des stands, V pour le son, T pour la trajectoire, P ou Échap pour la pause.`
                : `Monoplace de F1 en 3D aux couleurs de ${team.name}. Glisser pour la faire tourner, molette pour s'approcher.`
            }
            // La scène ne dépasse jamais l'écran, et au garage elle laisse la place à la bande d'écuries (76 px).
            // `svh` : la hauteur ne bouge pas quand la barre d'adresse apparaît ou disparaît, le rendu n'est donc pas
            // redimensionné en roulant.
            className={
              isFullscreen
                ? 'h-dvh'
                : driving
                  ? 'h-[min(460px,100svh)] min-[700px]:h-[min(540px,100svh)]'
                  : 'h-[min(340px,calc(100svh-76px))] min-[700px]:h-[min(540px,calc(100svh-76px))]'
            }
          />
          <LoadingBoard status={status} loadingLabel="Chargement de la voiture" readyLabel="Voiture prête" />
          {status === 'unavailable' && (
            <Message>
              <ErrorBoard title="Rendu 3D indisponible">
                WebGL est désactivé ou non pris en charge sur cet appareil. Le choix de l’écurie reste possible : ses couleurs et ses pilotes s’affichent dans le sélecteur.
              </ErrorBoard>
            </Message>
          )}
          {driving && (
            <DriveHud
              hud={hud}
              onTouch={setTouch}
              onQuit={() => act({ type: 'quit' })}
              onNextTyre={setNextTyre}
              onToggleTyres={toggleTyreMenu}
              onRestart={restartDriving}
              lowPads={isPhone}
            />
          )}
          {(driving || isFullscreen) && (
            // Disques sur socle (choix 6 B). En colonne sur écran étroit, où il n'y a la place que d'un bouton en
            // largeur entre les panneaux du tableau de bord ; en ligne ailleurs, pour ne pas descendre jusqu'aux feux.
            <div className="absolute top-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 min-[640px]:flex-row min-[640px]:items-start">
              <FrameDisc
                label={isFullscreen ? 'Quitter le plein écran' : 'Passer en plein écran'}
                pressed={isFullscreen}
                onClick={toggleFullscreen}
                icon={isFullscreen ? ICONS.fullscreenExit : ICONS.fullscreen}
                keyLabel="F"
              />
              {driving && (
                <>
                  <FrameDisc
                    label="Son du moteur"
                    pressed={soundOn}
                    bar={!soundOn}
                    onClick={() => writeSound(!soundOn)}
                    icon={ICONS.sound + (soundOn ? ICONS.soundOn : ICONS.soundOff)}
                    keyLabel="V"
                  />
                  {/* Deux flèches vers l'avant, violettes comme celles de la piste quand elles sont affichées. */}
                  <FrameDisc label="Trajectoire" pressed={lineOn} onClick={() => writeLine(!lineOn)} icon={ICONS.line} keyLabel="T" iconClassName={lineOn ? 'text-fastest' : ''} />
                  <FrameDisc label="Pause" onClick={() => act({ type: 'toggle' })} icon={ICONS.pause} keyLabel="P" />
                </>
              )}
            </div>
          )}
          {driving && pause.menu !== null && (
            <PauseMenu
              pause={pause}
              onAct={act}
              soundOn={soundOn}
              onSound={() => writeSound(!soundOn)}
              lineOn={lineOn}
              onLine={() => writeLine(!lineOn)}
              fullscreen={isFullscreen}
              onFullscreen={toggleFullscreen}
              assist={assist}
              assistChoices={ASSIST_CHOICES}
              onAssist={setAssist}
              raceText={hud && hud.race.total > 0 ? `Tour ${hud.race.lap} sur ${hud.race.total}.` : ''}
            />
          )}
          {/* En conduite sur téléphone, le bandeau cède la place à la piste. */}
          <div
            className={`pointer-events-none absolute bottom-4 left-0 max-w-full flex-col items-start ${driving && isPhone ? 'hidden' : 'flex'}`}
          >
            <span
              className="relative z-10 bg-white py-1 pr-9 pl-4 font-display text-[clamp(22px,3.2vw,34px)] leading-none font-extrabold text-bg uppercase italic [clip-path:polygon(0_0,100%_0,calc(100%_-_18px)_100%,0_100%)]"
              style={{ borderLeft: `10px solid ${team.colour}` }}
            >
              {team.name}
            </span>
            {team.drivers.length > 0 && (
              // Une puce par pilote : numéro de course dans une case blanche inclinée, puis le code.
              <span className="mt-[3px] flex gap-[3px]">
                {team.drivers.map((driver) => (
                  <span key={driver.code} className="flex h-[30px] items-stretch bg-panel/90 pr-3">
                    {driver.number != null && (
                      <span className="flex min-w-[34px] items-center justify-center bg-white pr-3 pl-2 font-display text-[17px] leading-none font-extrabold text-bg italic [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
                        {driver.number}
                      </span>
                    )}
                    <span className="flex items-center pl-2 font-display text-[18px] leading-none font-bold">{driver.code}</span>
                  </span>
                ))}
              </span>
            )}
          </div>
        </div>

        <TeamPicker teams={teams} selected={team.name} onSelect={setTeamName} locked={driving} />

        {/* Index souligné (livret) : la vue choisie est soulignée ; la zone cliquable fait 44 px au doigt. La rangée
            passe à la ligne au lieu de glisser : le bouton de rotation reste toujours à l'écran (2026-12-18). */}
        <div
          className="mt-3 flex flex-wrap items-center gap-x-[18px] gap-y-0 font-mono text-[13px]"
          role="group"
          aria-label="Angle de caméra"
        >
          <span aria-hidden="true" className="shrink-0 text-[11px] tracking-[0.1em] text-mute uppercase">
            Vue
          </span>
          {CAMERA_VIEWS.map((view) => (
            <button
              key={view.id}
              type="button"
              aria-pressed={activeView === view.id}
              disabled={driving}
              onClick={() => pickView(view)}
              className={`shrink-0 px-1.5 py-2.5 text-ink hover:text-white active:text-mute disabled:opacity-40 aria-pressed:font-semibold ${TOUCH} ${FOCUS}`}
            >
              <span className={activeView === view.id ? 'underline decoration-2 underline-offset-[5px]' : ''}>{view.label}</span>
            </button>
          ))}
          <button
            type="button"
            className={`ml-auto shrink-0 border border-line px-2 py-1 hover:border-mute active:border-ink disabled:opacity-40 ${TOUCH} ${FOCUS}`}
            aria-pressed={autoRotate}
            disabled={driving}
            onClick={toggleRotation}
          >
            <span aria-hidden="true">↻ </span>rotation : {autoRotate ? 'oui' : 'non'}
          </button>
        </div>
        <DriveButton
          driving={driving}
          quitLabel="Quitter la conduite"
          disabled={driveDisabled}
          onClick={toggleDriving}
          className="mt-2 h-14 w-full text-[22px] min-[1001px]:hidden"
        />
        {/* Hors du panneau repliable : la raison doit rester visible (et annoncée) près du bouton. */}
        <div role="status" className="mt-1 min-[1001px]:hidden">
          {circuitNotice}
        </div>
        <button
          type="button"
          aria-expanded={settingsOpen}
          aria-controls="reglages-conduite"
          onClick={() => setSettingsOpen(!settingsOpen)}
          className={`mt-2 flex min-h-14 w-full items-center justify-between gap-3 bg-panel px-3 py-2 text-left active:bg-line min-[1001px]:hidden ${TOUCH} ${FOCUS}`}
        >
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-[18px] leading-tight font-bold uppercase">Réglages de conduite</span>
            <span className="truncate text-[13px] text-mute">
              {activeCircuit?.name ?? 'Circuit fictif'}, {raceLabel(raceLaps).toLowerCase()}, aides : {assistChoice.label}
            </span>
          </span>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" className="shrink-0">
            <path d={settingsOpen ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
          </svg>
        </button>
        <div
          id="reglages-conduite"
          className={`flex-wrap items-end gap-x-4 gap-y-2 bg-panel px-3 py-3 min-[1001px]:mt-3 min-[1001px]:flex ${settingsOpen ? 'mt-px flex' : 'hidden'}`}
        >
          <label className="flex min-w-0 flex-col gap-1 text-[13px] text-mute uppercase compact:w-full">
            Circuit
            <select
              value={circuitKey}
              onChange={pickCircuit}
              disabled={circuits.length === 0}
              className={SELECT_CLASS}
            >
              <option value="">Circuit fictif</option>
              {circuits.map((circuit) => (
                <option key={circuit.key} value={circuit.key}>
                  {circuit.name} · {countryNameFr(circuit.country)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-[13px] text-mute uppercase compact:w-full">
            Course
            <select value={raceLaps} onChange={pickRaceLaps} className={SELECT_CLASS}>
              {RACE_LENGTHS.map((count) => (
                <option key={count} value={count}>
                  {raceLabel(count)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-[13px] text-mute uppercase compact:w-full">
            Pneus au départ
            <select value={compound} onChange={pickCompound} className={SELECT_CLASS}>
              {COMPOUND_IDS.map((id) => (
                <option key={id} value={id}>
                  {TYRES[id].label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-[13px] text-mute uppercase compact:w-full">
            Aides à la conduite
            <select
              value={assist}
              onChange={pickAssist}
              className={SELECT_CLASS}
            >
              {ASSIST_CHOICES.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.label}
                </option>
              ))}
            </select>
          </label>
          <DriveButton
            driving={driving}
            quitLabel="Quitter la conduite"
            disabled={driveDisabled}
            onClick={toggleDriving}
            className="px-4 py-1.5 text-[18px] max-[1001px]:hidden"
          />
          <button
            type="button"
            className={`${BUTTON_CLASS} text-[15px] disabled:opacity-40`}
            aria-pressed={isFullscreen}
            disabled={status !== 'ready'}
            onClick={toggleFullscreen}
          >
            Plein écran{driving ? ' (F)' : ''}
          </button>
          <div role="status" className="basis-full">
            <div className="max-[1001px]:hidden">{circuitNotice}</div>
            <p className="mt-1 text-[14px] text-mute">{assistChoice.hint}</p>
          </div>
        </div>
        {driving ? (
          <DriveHelp />
        ) : (
          <p className="mt-3 max-w-[70ch] text-[14px] text-mute max-[1001px]:max-w-[56ch]">
            {source === 'fallback'
              ? 'Le modèle 3D n’a pas pu être chargé : voici une monoplace stylisée construite en code, aux proportions d’une F1 de 2025. Ce n’est pas la reproduction d’une voiture précise.'
              : source === 'code'
                ? 'Monoplace stylisée construite en code aux cotes d’une F1 (2022-2025), pas une voiture réelle. Couleurs approchées ; logos et noms sont des marques de leurs propriétaires (projet étudiant non officiel). Numéro : premier pilote de l’écurie.'
                : 'Modèle 3D généré par IA à partir d’une image de F1 générique : ce n’est pas la reproduction d’une voiture précise. Les roues sont construites en code. Couleurs approchées ; logos et noms sont des marques de leurs propriétaires (projet étudiant non officiel). Numéro : premier pilote de l’écurie.'}
          </p>
        )}
      </section>

    </div>
  )
}

function DriveButton({ driving, quitLabel, disabled, onClick, className }) {
  const colours = driving ? 'bg-ink text-bg active:opacity-70' : 'bg-bg text-ink hover:bg-ink hover:text-bg active:bg-ink active:text-bg'
  return (
    <button
      type="button"
      className={`border border-ink font-display font-bold uppercase disabled:opacity-40 ${TOUCH} ${FOCUS} ${colours} ${className}`}
      disabled={disabled}
      onClick={onClick}
    >
      {driving ? quitLabel : 'Conduire'}
    </button>
  )
}

function Message({ children }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center px-6 text-center">{children}</div>
  )
}
