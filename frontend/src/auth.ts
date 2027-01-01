import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import type { Schemas } from './api/client'
import { settings } from './settings'

// Only `auth` is exported. All data goes through our own API (ADR 0001).
export const { auth } = createClient(
  settings.supabaseUrl,
  settings.supabasePublishableKey,
)

const ME = 'golf-journal-me'

/** Keeps the signed-in user on the phone, so that the app opens without signal. */
export const rememberMe = (me: Schemas['Me']) =>
  localStorage.setItem(ME, JSON.stringify(me))

/** Who used the app last, if they have not been signed out since. */
export function rememberedMe(): Schemas['Me'] | undefined {
  const me = localStorage.getItem(ME)
  return me === null ? undefined : JSON.parse(me)
}

/** The signed-in user's id, `null` when signed out, or `undefined` while finding out. */
export function useUserId(): string | null | undefined {
  const [userId, setUserId] = useState<string | null | undefined>(
    () => rememberedMe()?.id,
  )
  useEffect(() => {
    const signedOut = () => {
      localStorage.removeItem(ME)
      setUserId(null)
    }
    // Also fires once straight away with the saved session.
    const { data } = auth.onAuthStateChange((event, session) => {
      if (session) return setUserId(session.user.id)
      if (event === 'SIGNED_OUT') return signedOut()
      // A login lasts an hour and then needs signal to renew. Without any there is no session
      // either, but an error. Asked later, as Supabase cannot answer in here.
      setTimeout(async () => {
        const { data, error } = await auth.getSession()
        if (!data.session && !error) signedOut()
      })
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return userId
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) throw error
}
