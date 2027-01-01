import { useCallback, useState } from 'react'
import { api, type Schemas } from '../api/client'
import { useLoaded } from '../api/useLoaded'
import {
  isComplete,
  isEmpty,
  NOTHING,
  strokeCount,
  withoutLastEntry,
  type HoleRecord,
} from './holeRecord'

/** A hole being played, with what is recorded on it. */
export interface Hole {
  number: number
  par: number
  record: HoleRecord
  /** So far. `undefined` if nothing is recorded. */
  strokes?: number
  isComplete: boolean
  canUndo: boolean
  /** What is wrong with the last change to it. */
  problem?: string
}

/** A hole as it is on this phone. */
interface LocalHole {
  record: HoleRecord
  /** Goes up with every change, so that the API can tell which copy is newer. */
  revision: number
  /** What was there before each change, newest last. */
  before: HoleRecord[]
  saving: boolean
  /** `failed` stays until the hole is saved. `replaced` means another phone was first. */
  problem?: 'failed' | 'replaced'
}

/** How long to wait for an answer. Signal on a course can be too weak to fail outright. */
const SAVE_TIMEOUT_MS = 15_000

/** Loads a Round and records its holes. Each change shows at once and is saved meanwhile. */
export function useRound(id: string) {
  const load = useCallback(
    () => api.GET('/rounds/{round_id}', { params: { path: { round_id: id } } }),
    [id],
  )
  const loaded = useLoaded(load)
  const round = loaded.data
  /** Holes changed since the Round was loaded, by number. */
  const [changed, setChanged] = useState<Record<number, LocalHole>>({})

  const localHole = (number: number): LocalHole =>
    changed[number] ??
    fromSaved(round?.scorecard.holes.find((hole) => hole.number === number))

  const holes: Hole[] = (round?.holes ?? []).map(({ number, par }) => {
    const { record, before, problem } = localHole(number)
    return {
      number,
      par,
      record,
      strokes: isEmpty(record) ? undefined : strokeCount(record),
      isComplete: isComplete(record),
      canUndo: before.length > 0 || !isEmpty(record),
      problem: problem && PROBLEMS[problem](number),
    }
  })

  const save = async (number: number, hole: LocalHole) => {
    /** The user may have changed the hole again meanwhile, and that change reports for itself. */
    const settle = (settled: LocalHole) =>
      setChanged((changed) =>
        changed[number].revision === hole.revision
          ? { ...changed, [number]: settled }
          : changed,
      )
    setChanged((changed) => ({ ...changed, [number]: { ...hole, saving: true } }))
    try {
      const { data } = await api.PUT(
        '/scorecards/{scorecard_id}/holes/{number}',
        {
          params: { path: { scorecard_id: round!.scorecard.id, number } },
          body: {
            revision: hole.revision,
            stroke_count: hole.record.countOnly,
            strokes: hole.record.strokes,
            putting: hole.record.putting,
          },
          signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
        },
      )
      if (data) {
        const saved = fromSaved(data)
        const isOurs =
          saved.revision === hole.revision && isSame(saved.record, hole.record)
        settle(
          isOurs
            ? { ...hole, saving: false, problem: undefined }
            : { ...saved, problem: 'replaced' },
        )
        return
      }
    } catch {
      // Reported below, like any other failure.
    }
    settle({ ...hole, saving: false, problem: 'failed' })
  }

  const failed = Object.entries(changed).filter(
    ([, hole]) => hole.problem === 'failed',
  )
  /** Sends again what could not be saved, except a hole that is being sent anyway. */
  const saveFailed = (except?: number) => {
    for (const [number, hole] of failed) {
      if (!hole.saving && Number(number) !== except) save(Number(number), hole)
    }
  }

  const change = (number: number, record: HoleRecord, before: HoleRecord[]) => {
    const { revision, problem } = localHole(number)
    save(number, {
      record,
      // A change that seemed to fail may still arrive, so its revision is never used again.
      revision: revision + 1,
      before,
      saving: true,
      problem: problem === 'failed' ? problem : undefined,
    })
    saveFailed(number)
  }

  return {
    loaded,
    holes,
    record: (number: number, record: HoleRecord) => {
      const hole = localHole(number)
      change(number, record, [...hole.before, hole.record])
    },
    /** Takes back the last change to a hole, or its last entry if the app was closed since. */
    undo: (number: number) => {
      const { before, record } = localHole(number)
      change(number, before.at(-1) ?? withoutLastEntry(record), before.slice(0, -1))
    },
    /** Set while there are holes that could not be saved. */
    unsaved:
      failed.length > 0
        ? {
            saving: failed.every(([, hole]) => hole.saving),
            saveAgain: () => saveFailed(),
          }
        : undefined,
  }
}

const PROBLEMS = {
  failed: (number: number) => `Hole ${number} is not saved. Check your signal.`,
  replaced: (number: number) =>
    `Hole ${number} was already changed elsewhere, and now shows that. Correct it if it is wrong.`,
}

function fromSaved(hole: Schemas['SavedHole'] | undefined): LocalHole {
  const isCountOnly = hole && hole.strokes.length === 0 && hole.is_complete
  return {
    record: hole
      ? {
          countOnly: isCountOnly ? hole.stroke_count : undefined,
          strokes: hole.strokes,
          putting: hole.putting ?? undefined,
        }
      : NOTHING,
    revision: hole?.revision ?? 0,
    before: [],
    saving: false,
  }
}

function isSame(a: HoleRecord, b: HoleRecord): boolean {
  const content = ({ countOnly, strokes, putting }: HoleRecord) =>
    JSON.stringify([
      countOnly,
      strokes.map((stroke) => [
        stroke.club,
        stroke.starting_position,
        stroke.result,
        stroke.penalty_strokes,
        stroke.forward_drop,
      ]),
      putting?.first_putt_distance,
      putting?.putts,
    ])
  return content(a) === content(b)
}
