import { useEffect, useState } from 'react'
import { api } from './api/client'
import type { components } from './api/schema'
import { auth, signInWithGoogle, useSession } from './auth'

export default function App() {
  const session = useSession()
  if (session === undefined) return <main>Loading…</main>
  if (session === null) return <SignIn />
  return <Home key={session.user.id} />
}

function SignIn() {
  // Supabase reports a cancelled or refused sign-in in the address it returns to.
  const [failed, setFailed] = useState(() =>
    /[?#&]error=/.test(window.location.href),
  )
  return (
    <main>
      <h1>Golf Journal</h1>
      <button
        type="button"
        onClick={() => signInWithGoogle().catch(() => setFailed(true))}
      >
        Sign in with Google
      </button>
      {failed && <p role="alert">Sign-in did not work. Please try again.</p>}
    </main>
  )
}

function Home() {
  const [me, setMe] = useState<components['schemas']['Me']>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    api
      .GET('/me')
      .then(({ data }) => {
        if (!current) return
        setMe(data)
        setFailed(!data)
      })
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [attempt])

  return (
    <main>
      <h1>Golf Journal</h1>
      {me && <p>Signed in as {me.name}</p>}
      {!me && !failed && <p>Loading…</p>}
      {failed && (
        <>
          <p role="alert">Your details could not be loaded.</p>
          <button type="button" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </>
      )}
      <button type="button" onClick={() => auth.signOut({ scope: 'local' })}>
        Sign out
      </button>
    </main>
  )
}
