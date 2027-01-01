import { createContext, useContext, useSyncExternalStore } from 'react'
import type { PhoneRounds } from './phoneRounds'

export const PhoneRoundsContext = createContext<PhoneRounds | undefined>(undefined)

/** The signed-in user's Rounds on this phone, and what state they are in now. */
export function usePhoneRounds() {
  const phone = useContext(PhoneRoundsContext)
  if (!phone) throw new Error('Nobody is signed in.')
  return { phone, ...useSyncExternalStore(phone.subscribe, phone.getState) }
}
