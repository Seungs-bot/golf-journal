import { useCallback } from 'react'
import { useLoaded } from '../api/useLoaded'
import {
  isComplete,
  isEmpty,
  strokeCount,
  withoutLastEntry,
  type HoleRecord,
} from './holeRecord'
import { isHoleSynced, NEW_HOLE, type PhoneHole, type PhoneRound } from './phoneRounds'
import { usePhoneRounds } from './usePhoneRounds'

/** A hole being played, with what is recorded on it. */
export interface Hole {
  number: number
  par: number
  record: HoleRecord
  /** So far. `undefined` if nothing is recorded. */
  strokeCount?: number
  isComplete: boolean
  canUndo: boolean
  /** `false` while the last change is only on this phone. */
  isSynced: boolean
  /** Shows another phone's version, and the user has not seen that yet. */
  wasReplaced: boolean
}

/** The holes of a Round as they are on this phone. */
export const holesOf = ({ details, holes }: PhoneRound): Hole[] =>
  details.holes.map(({ number, par }) => {
    const hole = holes[number] ?? NEW_HOLE
    const { record, before, wasReplaced } = hole
    return {
      number,
      par,
      record,
      strokeCount: isEmpty(record) ? undefined : strokeCount(record),
      isComplete: isComplete(record),
      canUndo: before.length > 0 || !isEmpty(record),
      isSynced: isHoleSynced(hole),
      wasReplaced,
    }
  })

/** Opens a Round and changes its Scorecard. Every change is on the phone first, then syncs. */
export function useRound(id: string) {
  const { phone, rounds, gone, storageFailed } = usePhoneRounds()
  // What is on the phone shows at once. This adds what other phones changed.
  const load = useCallback(
    async () => ({ data: (await phone.refresh(id)) || undefined }),
    [phone, id],
  )
  const loaded = useLoaded(load)
  const round = rounds?.[id]
  const phoneHole = (number: number) => round?.holes[number] ?? NEW_HOLE

  const change = (
    number: number,
    record: HoleRecord,
    others: Pick<PhoneHole, 'before' | 'wasReplaced'>,
  ) => {
    const hole = phoneHole(number)
    // A change that seemed to fail may still arrive, so its revision is never used again.
    const revision = hole.revision + 1
    phone.changeHole(id, number, { ...hole, ...others, record, revision })
  }

  return {
    loaded,
    /** `undefined` until it is on this phone. */
    round,
    holes: round ? holesOf(round) : [],
    /** Whether the user's Scorecard was deleted, here or elsewhere. */
    isGone: gone.includes(id),
    /** Whether closing the app would lose what has not synced. */
    storageFailed,
    finish: () => phone.finish(id),
    deleteScorecard: () => phone.deleteScorecard(id),
    record: (number: number, record: HoleRecord) => {
      const { before, record: old, wasReplaced } = phoneHole(number)
      change(number, record, { before: [...before, old], wasReplaced })
    },
    /** Takes back the last change to a hole, or its last entry if that is not known. */
    undo: (number: number) => {
      const { before, record } = phoneHole(number)
      change(number, before.at(-1) ?? withoutLastEntry(record), {
        before: before.slice(0, -1),
        wasReplaced: false,
      })
    },
    /** Stops mentioning that another phone's version replaced this one's. */
    acknowledge: (number: number) =>
      phone.changeHole(id, number, { ...phoneHole(number), wasReplaced: false }),
  }
}
