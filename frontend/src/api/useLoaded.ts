import { useEffect, useState } from 'react'

export interface Loaded<T> {
  /** `undefined` until it has loaded. */
  data?: T
  failed: boolean
  /** Loads again, keeping the old data on the screen until the new data is there. */
  reload: () => void
}

/**
 * Loads from the API when the screen opens, and again whenever `reloadOn` changes.
 * `load` must stay the same function between renders.
 */
export function useLoaded<T>(
  load: () => Promise<{ data?: T }>,
  reloadOn?: string,
): Loaded<T> {
  const [data, setData] = useState<T>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    load()
      .then(({ data }) => {
        if (!current) return
        setData(data)
        setFailed(data === undefined)
      })
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [load, attempt, reloadOn])

  return { data, failed, reload: () => setAttempt(attempt + 1) }
}
