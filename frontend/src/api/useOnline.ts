import { useSyncExternalStore } from 'react'

function subscribe(listener: () => void) {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

/** `false` if there is certainly no signal. If `true`, it can still be too weak to use. */
export const useOnline = () =>
  useSyncExternalStore(subscribe, () => navigator.onLine)
