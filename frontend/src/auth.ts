import { createClient, type Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { settings } from './settings'

// Only `auth` is exported. All data goes through our own API (ADR 0001).
export const { auth } = createClient(
  settings.supabaseUrl,
  settings.supabasePublishableKey,
)

/** The signed-in session, `null` when signed out, or `undefined` while finding out. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    // Also fires once straight away with the saved session.
    const { data } = auth.onAuthStateChange((_event, session) =>
      setSession(session),
    )
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) throw error
}
