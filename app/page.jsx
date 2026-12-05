import { redirect } from 'next/navigation'

// Le site ne contient plus que le garage (2026-12-04) : l'accueil y renvoie.
export default function Home() {
  redirect('/garage')
}
