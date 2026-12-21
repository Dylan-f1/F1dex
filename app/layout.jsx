import { Barlow_Condensed, IBM_Plex_Mono, Saira_Condensed, Saira_Semi_Condensed } from 'next/font/google'
import Link from 'next/link'
import './globals.css'

const sairaCondensed = Saira_Condensed({
  subsets: ['latin'],
  // Pas d'italique réel chez Google : la classe `italic` donne l'inclinaison synthétique de la maquette.
  weight: ['500', '700', '800'],
  variable: '--font-saira-condensed',
  display: 'swap',
})

const sairaSemiCondensed = Saira_Semi_Condensed({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-saira-semi',
  display: 'swap',
})

// IBM Plex Mono : sous-titre de l'en-tête, index des caméras, touches (capsules). Choisie par Dylan avec les options C
// et 15 A de la page de choix du garage (2026-12-17).
const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-plex-mono',
  display: 'swap',
})

// Barlow Condensed : seulement les écrans d'attente et d'erreur (option 14 B). Rare, donc pas de préchargement.
const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '800'],
  variable: '--font-barlow-condensed',
  display: 'swap',
  preload: false,
})

export const metadata = {
  title: 'SpeedTrack Paddock',
  description: 'Le garage des écuries de F1 : choisis une monoplace, fais-la tourner et conduis-la sur les circuits.',
}

// Page toujours sombre : la barre du navigateur sur téléphone prend la couleur du fond, et les commandes natives
// (menus déroulants, barres de défilement) sont dessinées en sombre. `#0c0f14` = `--color-bg`.
export const viewport = {
  themeColor: '#0c0f14',
  colorScheme: 'dark',
}

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={`overflow-x-clip [-webkit-tap-highlight-color:transparent] [-webkit-text-size-adjust:100%] ${sairaCondensed.variable} ${sairaSemiCondensed.variable} ${plexMono.variable} ${barlowCondensed.variable}`}>
      <body className="min-h-screen overflow-x-clip bg-bg font-text text-base text-ink antialiased">
        {/* Lien d'évitement : premier élément atteint au clavier, visible seulement quand il a le focus. */}
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:bg-ink focus:px-3 focus:py-2 focus:font-display focus:text-[16px] focus:font-bold focus:text-bg focus:uppercase focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-fastest"
        >
          Aller au contenu
        </a>
        <header className="mx-auto flex max-w-[1380px] items-baseline gap-6 px-[clamp(12px,3vw,40px)] pt-3 pointer-coarse:pt-1">
          <Link
            href="/garage"
            className="inline-flex touch-manipulation font-display text-xl font-extrabold tracking-wide uppercase italic focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-fastest pointer-coarse:min-h-11 pointer-coarse:items-center"
          >
            SpeedTrack Paddock
          </Link>
        </header>
        {children}
      </body>
    </html>
  )
}
