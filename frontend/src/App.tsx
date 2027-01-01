import { useEffect, useState } from 'react'
import { api } from './api/client'
import type { components } from './api/schema'
import { auth, signInWithGoogle, useSession } from './auth'
import { Button, ErrorAlert } from './ui/forms'
import { Card, Page, WelcomeScreen } from './ui/layout'

export default function App() {
  const session = useSession()
  if (session === undefined) return <WelcomeScreen>Loading…</WelcomeScreen>
  if (session === null) return <SignIn />
  return <Home key={session.user.id} />
}

function SignIn() {
  // Supabase reports a cancelled or refused sign-in in the address it returns to.
  const [failed, setFailed] = useState(() =>
    /[?#&]error=/.test(window.location.href),
  )
  return (
    <WelcomeScreen>
      <h1>Golf Journal</h1>
      <p>See where your strokes go.</p>
      {failed && (
        <ErrorAlert>Sign-in did not work. Please try again.</ErrorAlert>
      )}
      <Button
        look="main"
        onClick={() => signInWithGoogle().catch(() => setFailed(true))}
      >
        Sign in with Google
      </Button>
    </WelcomeScreen>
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
    <Page title="Golf Journal">
      {me && <Card>Signed in as {me.name}</Card>}
      {!me && !failed && <p>Loading…</p>}
      {failed && (
        <>
          <ErrorAlert>Your details could not be loaded.</ErrorAlert>
          <Button look="main" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </Button>
        </>
      )}
      <Button onClick={() => auth.signOut({ scope: 'local' })}>Sign out</Button>
    </Page>
  )
}
