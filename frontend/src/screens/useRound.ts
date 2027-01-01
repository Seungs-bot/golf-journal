import { useCallback, useRef, useState } from 'react'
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
  strokeCount?: number
  isComplete: boolean
  canUndo: boolean
}

/** Something the user should know about a hole they recorded. */
export interface SaveProblem {
  number: number
  message: string
  /**
   * `failed` stays until the hole is saved. `replaced` means another phone was first, and
   * stays until the user has seen it.
   */
  kind: 'failed' | 'replaced'
  /** Whether it is being sent again now. */
  saving: boolean
}

/** A hole as it is on this phone. */
interface LocalHole {
  record: HoleRecord
  /** Goes up with every change, so that the API can tell which copy is newer. */
  revision: number
  /** What was there before each change, newest last. */
  before: HoleRecord[]
  saving: boolean
  problem?: SaveProblem['kind']
}

/** How long to wait for an answer. Signal on a course can be too weak to fail outright. */
const SAVE_TIMEOUT_MS = 15_000

/** Loads a Round and changes its Scorecard. Each hole shows at once and is saved meanwhile. */
export function useRound(id: string) {
  /** Whether the user's Scorecard was deleted, here or before this opened. */
  const [isGone, setIsGone] = useState(false)
  const load = useCallback(async () => {
    const answer = await api.GET('/rounds/{round_id}', {
      params: { path: { round_id: id } },
    })
    if (answer.response.status === 404) setIsGone(true)
    return answer
  }, [id])
  const loaded = useLoaded(load)
  const round = loaded.data
  /** Holes changed since the Round was loaded, by number. */
  const [changed, setChanged] = useState<Record<number, LocalHole>>({})
  /** The same, for a save to see what was tapped while it waited. */
  const latest = useRef(changed)
  /** Whether the Scorecard was finished since it was loaded. */
  const [finishedNow, setFinishedNow] = useState(false)

  const update = (number: number, hole: LocalHole) => {
    latest.current = { ...latest.current, [number]: hole }
    setChanged(latest.current)
  }

  const localHole = (number: number): LocalHole =>
    changed[number] ??
    fromSaved(round?.scorecard.holes.find((hole) => hole.number === number))

  const holes: Hole[] = (round?.holes ?? []).map(({ number, par }) => {
    const { record, before } = localHole(number)
    return {
      number,
      par,
      record,
      strokeCount: isEmpty(record) ? undefined : strokeCount(record),
      isComplete: isComplete(record),
      canUndo: before.length > 0 || !isEmpty(record),
    }
  })

  /** Returns what the API then has, or `undefined` if that is not known. */
  const send = async (number: number, { record, revision }: LocalHole) => {
    try {
      const { data } = await api.PUT(
        '/scorecards/{scorecard_id}/holes/{number}',
        {
          params: { path: { scorecard_id: round!.scorecard.id, number } },
          body: {
            revision,
            stroke_count: record.countOnly,
            strokes: record.strokes,
            putting: record.putting,
          },
          signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
        },
      )
      return data && fromSaved(data)
    } catch {
      return undefined
    }
  }

  /**
   * Saves a hole, and then again if it changed meanwhile. Only one copy is on its way at a
   * time: a newer one would overwrite another phone's version before we heard about that.
   */
  const save = async (number: number) => {
    if (latest.current[number].saving) return
    for (;;) {
      const sent = { ...latest.current[number], saving: true }
      update(number, sent)
      const saved = await send(number, sent)
      const now = latest.current[number]
      if (!saved) {
        return update(number, { ...now, saving: false, problem: 'failed' })
      }
      if (saved.revision !== sent.revision || !isSame(saved.record, sent.record)) {
        return update(number, { ...saved, problem: 'replaced' })
      }
      if (now.revision === sent.revision) {
        const problem = now.problem === 'failed' ? undefined : now.problem
        return update(number, { ...now, saving: false, problem })
      }
    }
  }

  const problems: SaveProblem[] = Object.entries(changed)
    .flatMap(([key, { problem, saving }]) => {
      const number = Number(key)
      if (!problem) return []
      return { number, message: MESSAGES[problem](number), kind: problem, saving }
    })
    // Those that can still be lost come first.
    .sort((a, b) => a.kind.localeCompare(b.kind))

  const saveFailed = () => {
    for (const { number, kind } of problems) {
      if (kind === 'failed') save(number)
    }
  }

  const change = (number: number, record: HoleRecord, before: HoleRecord[]) => {
    const { revision, saving, problem } = localHole(number)
    update(number, {
      record,
      // A change that seemed to fail may still arrive, so its revision is never used again.
      revision: revision + 1,
      before,
      saving,
      problem,
    })
    save(number)
    saveFailed()
  }

  /** What a request about the whole Scorecard needs. */
  const scorecardRequest = () => ({
    params: { path: { scorecard_id: round!.scorecard.id } },
    signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
  })

  return {
    loaded,
    holes,
    /** Whether a hole is on its way, so it is not known yet whether it will be saved. */
    isSaving: Object.values(changed).some(({ saving }) => saving),
    isFinished: finishedNow || Boolean(round?.scorecard.is_finished),
    /** Returns whether it worked. Trying again does no harm. */
    finish: async () => {
      const { response } = await api.PUT(
        '/scorecards/{scorecard_id}/finished',
        scorecardRequest(),
      )
      if (response.ok) setFinishedNow(true)
      return response.ok
    },
    isGone,
    /** Returns whether it worked. Trying again does no harm. */
    deleteScorecard: async () => {
      const { response } = await api.DELETE(
        '/scorecards/{scorecard_id}',
        scorecardRequest(),
      )
      // It may be gone already, if the first answer was lost.
      const worked = response.ok || response.status === 404
      if (worked) setIsGone(true)
      return worked
    },
    record: (number: number, record: HoleRecord) => {
      const hole = localHole(number)
      change(number, record, [...hole.before, hole.record])
    },
    /** Takes back the last change to a hole, or its last entry if the app was closed since. */
    undo: (number: number) => {
      const { before, record } = localHole(number)
      change(number, before.at(-1) ?? withoutLastEntry(record), before.slice(0, -1))
    },
    /** The most urgent first. */
    problems,
    /** Sends the hole again if it failed, or else stops mentioning it. */
    resolve: ({ number, kind }: SaveProblem) => {
      if (kind === 'failed') save(number)
      else update(number, { ...latest.current[number], problem: undefined })
    },
  }
}

const MESSAGES = {
  failed: (number: number) => `Hole ${number} is not saved. Check your signal.`,
  replaced: (number: number) =>
    `Hole ${number} was already changed elsewhere, and now shows that.`,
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
