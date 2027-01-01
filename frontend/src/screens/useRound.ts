import { useCallback } from 'react'
import { useLoaded } from '../api/useLoaded'
import type { ClubName } from '../clubs'
import {
  isComplete,
  isEmpty,
  strokeCount,
  type HoleRecord,
} from './holeRecord'
import { isHoleSynced, NEW_HOLE, type PhoneRound } from './phoneRounds'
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
  /** What was recorded here before another phone's version replaced it, until the user chose. */
  replaced?: HoleRecord
  /** It cannot sync until it is corrected. */
  isRefused: boolean
}

/** The holes of a Round as they are on this phone. */
export const holesOf = ({ details, holes }: PhoneRound): Hole[] =>
  details.holes.map(({ number, par }) => {
    const hole = holes[number] ?? NEW_HOLE
    const { record, before, replaced, isRefused } = hole
    return {
      number,
      par,
      record,
      strokeCount: isEmpty(record) ? undefined : strokeCount(record),
      isComplete: isComplete(record),
      canUndo: before.length > 0 || !isEmpty(record),
      isSynced: isHoleSynced(hole),
      replaced,
      isRefused,
    }
  })

/** Opens a Round and changes its Scorecard. Every change is on the phone first, then syncs. */
export function useRound(id: string) {
  const { phone, rounds, gone, storageFailed } = usePhoneRounds()
  // What is on the phone shows at once. This adds what other phones changed.
  const load = useCallback(() => phone.refresh(id), [phone, id])
  const loaded = useLoaded(load)
  const round = rounds?.[id]
  return {
    loaded,
    /** `undefined` until it is on this phone. */
    round,
    holes: round ? holesOf(round) : [],
    /** Whether the user's Scorecard was deleted, here or elsewhere. */
    isGone: gone.includes(id),
    /** Whether closing the app would lose what has not synced. */
    storageFailed,
    changeClubSet: (clubs: ClubName[]) => phone.changeClubSet(id, clubs),
    finish: () => phone.finish(id),
    deleteScorecard: () => phone.deleteScorecard(id),
    record: (number: number, record: HoleRecord) =>
      phone.record(id, number, record),
    undo: (number: number) => phone.undo(id, number),
    /** After another phone's version replaced the one recorded here: which one stays. */
    settle: (number: number, choice: 'theirs' | 'mine') =>
      phone.settle(id, number, choice),
  }
}
