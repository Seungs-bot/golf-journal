import { createStore, del, entries, update } from 'idb-keyval'
import { api, refusalText, type Schemas } from '../api/client'
import { auth } from '../auth'
import { isSame, NOTHING, type HoleRecord } from './holeRecord'

type SavedRound = Schemas['SavedRound']

/** A hole as it is on this phone. */
export interface PhoneHole {
  record: HoleRecord
  /** Goes up with every change, so that the API can tell which copy is newer. */
  revision: number
  /** The newest revision the API is known to have, or 0. It lags behind until the hole syncs. */
  savedRevision: number
  /** Copies sent without an answer. The API may have any of them. */
  unanswered: { revision: number; record: HoleRecord }[]
  /** What was there before each change, newest last. */
  before: HoleRecord[]
  /** Another phone's version took the place of this one's, and the user has not seen that yet. */
  wasReplaced: boolean
}

/** A Round that was opened on this phone, with the user's Scorecard. */
export interface PhoneRound {
  details: Omit<SavedRound, 'scorecard'>
  scorecardId: string
  /** Only those with something recorded, or undone. */
  holes: Record<number, PhoneHole>
  /** `waiting` means finished here, but the API does not know yet. */
  finished: 'no' | 'waiting' | 'yes'
}

interface State {
  /** By id. `undefined` until they are read from the phone. */
  rounds?: Record<string, PhoneRound>
  /** Ids of Rounds in which the user's Scorecard turned out to be deleted. */
  gone: string[]
  /** The phone refused to store something, so it is lost if the app closes before it syncs. */
  storageFailed: boolean
}

const RETRY_MS = 30_000

/** One entry for each user and Round. */
const storage = createStore('golf-journal', 'rounds')

export const isHoleSynced = (hole: PhoneHole) =>
  hole.revision === hole.savedRevision

export const unsyncedHoles = ({ holes }: PhoneRound) =>
  Object.values(holes).filter((hole) => !isHoleSynced(hole)).length

export const isRoundSynced = (round: PhoneRound) =>
  round.finished !== 'waiting' && unsyncedHoles(round) === 0

/** Whether anyone's changes on this phone still have to sync, even if signed out. */
export async function hasUnsyncedRounds(): Promise<boolean> {
  const stored = await entries<string, PhoneRound>(storage)
  return stored.some(([, round]) => !isRoundSynced(round))
}

/**
 * One user's Rounds on this phone. Every change is stored here first and then sent to the API,
 * at once or when there is signal again. What is not sent stays, even if the login ends.
 */
export class PhoneRounds {
  private readonly userId: string
  private state: State = { gone: [], storageFailed: false }
  private readonly listeners = new Set<() => void>()
  private readonly ready: Promise<void>
  private isRunning = false
  private isSyncing = false
  private syncAgain = false

  constructor(userId: string) {
    this.userId = userId
    this.ready = this.read()
  }

  // For `useSyncExternalStore`.
  readonly getState = (): State => this.state
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Syncs now and whenever it may work again. Returns how to stop, such as on signing out. */
  start() {
    const sync = () => void this.sync()
    const syncIfVisible = () => {
      if (document.visibilityState === 'visible') sync()
    }
    this.isRunning = true
    sync()
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', syncIfVisible)
    // Weak signal can fail and recover without the phone ever noticing.
    const timer = setInterval(sync, RETRY_MS)
    return () => {
      this.isRunning = false
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', syncIfVisible)
      clearInterval(timer)
    }
  }

  /** Puts a Round from the API on the phone, without losing what has not synced. */
  add(saved: SavedRound): void {
    void this.write(saved.id, (round) => withSaved(round, saved))
  }

  /** Gets a Round from the API again. Returns whether that worked. */
  async refresh(id: string): Promise<boolean> {
    await this.ready
    const { data, error, response } = await api.GET('/rounds/{round_id}', {
      params: { path: { round_id: id } },
    })
    if (data && !this.state.gone.includes(id)) this.add(data)
    if (await this.isDeleted(response, error)) this.forget(id)
    return Boolean(data)
  }

  changeHole(id: string, number: number, hole: PhoneHole): void {
    void this.setHole(id, number, hole).then(() => this.sync())
  }

  /** Allowed at any time. The API hears of it after the last hole. */
  finish(id: string): void {
    void this.update(id, (round) => ({
      ...round,
      finished: round.finished === 'yes' ? 'yes' : 'waiting',
    })).then(() => this.sync())
  }

  /** Needs signal. Returns whether it worked. Trying again does no harm. */
  async deleteScorecard(id: string): Promise<boolean> {
    const { error, response } = await api.DELETE('/scorecards/{scorecard_id}', {
      params: { path: { scorecard_id: this.state.rounds![id].scorecardId } },
    })
    // It may be gone already, if the first answer was lost.
    const worked = response.ok || (await this.isDeleted(response, error))
    if (worked) this.forget(id)
    return worked
  }

  /** Sends everything that has not synced. If that is happening already, tries once more after. */
  private async sync(): Promise<void> {
    this.syncAgain = true
    if (this.isSyncing) return
    this.isSyncing = true
    while (this.syncAgain) {
      this.syncAgain = false
      // Without an answer, everything stays on the phone for the next time.
      await this.sendAll().catch(() => undefined)
    }
    this.isSyncing = false
  }

  /** One request at a time, so that each hole's copies arrive in order. */
  private async sendAll(): Promise<void> {
    await this.ready
    /** Copies the API would not take. They must not hold up the others. */
    const refused = new Set<HoleRecord>()
    while (this.isRunning && navigator.onLine) {
      const next = this.nextToSend(refused)
      if (!next) return
      const { id, round, number } = next
      const { error, response } =
        number === undefined
          ? await this.sendFinished(id, round)
          : await this.sendHole(id, round, number)
      if (response.ok) continue
      if (await this.isDeleted(response, error)) this.forget(id)
      else if (response.status === 422 && number !== undefined) {
        refused.add(round.holes[number].record)
      } else return
    }
  }

  /** A hole, or if all those in a Round have synced, that it is finished. */
  private nextToSend(refused: Set<HoleRecord>) {
    for (const [id, round] of Object.entries(this.state.rounds ?? {})) {
      for (const [number, hole] of Object.entries(round.holes)) {
        if (isHoleSynced(hole) || refused.has(hole.record)) continue
        return { id, round, number: Number(number) }
      }
      if (round.finished === 'waiting' && unsyncedHoles(round) === 0) {
        return { id, round }
      }
    }
  }

  private async sendFinished(id: string, { scorecardId }: PhoneRound) {
    const answer = await api.PUT('/scorecards/{scorecard_id}/finished', {
      params: { path: { scorecard_id: scorecardId } },
    })
    if (answer.response.ok) {
      await this.update(id, (round) => ({ ...round, finished: 'yes' }))
    }
    return answer
  }

  private async sendHole(id: string, round: PhoneRound, number: number) {
    const hole = round.holes[number]
    const { record, revision } = hole
    if (!hole.unanswered.some((copy) => copy.revision === revision)) {
      const unanswered = [...hole.unanswered, { revision, record }]
      // Stored before it is sent, in case the app closes before the answer comes.
      await this.setHole(id, number, { ...hole, unanswered })
    }
    const answer = await api.PUT('/scorecards/{scorecard_id}/holes/{number}', {
      params: { path: { scorecard_id: round.scorecardId, number } },
      body: {
        revision,
        based_on: hole.savedRevision,
        stroke_count: record.countOnly,
        strokes: record.strokes,
        putting: record.putting,
      },
    })
    // It may have changed meanwhile, or the Scorecard may have been deleted.
    const now = this.state.rounds?.[id]?.holes[number]
    if (answer.data && now) {
      await this.setHole(id, number, withAnswer(now, answer.data))
    }
    return answer
  }

  /**
   * Whether the API says that the user has no such Scorecard. Nothing may be thrown away because
   * of an error page, or because someone else has signed in meanwhile.
   */
  private async isDeleted(
    response: Response,
    error: Parameters<typeof refusalText>[0],
  ): Promise<boolean> {
    if (response.status !== 404 || !refusalText(error)) return false
    const { data } = await auth.getSession()
    return data.session?.user.id === this.userId
  }

  private async read(): Promise<void> {
    const rounds: Record<string, PhoneRound> = {}
    try {
      for (const [key, round] of await entries<string, PhoneRound>(storage)) {
        if (key === this.key(round.details.id)) rounds[round.details.id] = round
      }
      // Asks the phone not to clear this when it runs out of space.
      void navigator.storage?.persist?.()
    } catch {
      this.setState({ storageFailed: true })
    }
    this.setState({ rounds })
  }

  private key(id: string): string {
    return `${this.userId}/${id}`
  }

  private setState(changes: Partial<State>): void {
    this.state = { ...this.state, ...changes }
    for (const listener of this.listeners) listener()
  }

  private setHole(id: string, number: number, hole: PhoneHole): Promise<void> {
    return this.update(id, (round) => ({
      ...round,
      holes: { ...round.holes, [number]: hole },
    }))
  }

  /** Does nothing if the Round is gone. */
  private async update(
    id: string,
    change: (round: PhoneRound) => PhoneRound,
  ): Promise<void> {
    const now = this.state.rounds?.[id]
    if (now) await this.write(id, (round) => change(round ?? now))
  }

  /**
   * Changes a Round on the screen at once, then in the phone's storage. Each is given its own
   * old version, so that the app being open twice does not undo changes to other holes.
   */
  private async write(
    id: string,
    change: (round: PhoneRound | undefined) => PhoneRound,
  ): Promise<void> {
    const before = this.state.rounds?.[id]
    this.setState({ rounds: { ...this.state.rounds, [id]: change(before) } })
    try {
      await update<PhoneRound>(
        this.key(id),
        (stored) => change(stored ?? before),
        storage,
      )
    } catch {
      this.setState({ storageFailed: true })
    }
  }

  private forget(id: string): void {
    const { [id]: _, ...rounds } = this.state.rounds ?? {}
    this.setState({ rounds, gone: [...this.state.gone, id] })
    del(this.key(id), storage).catch(() => undefined)
  }
}

function withSaved(round: PhoneRound | undefined, saved: SavedRound): PhoneRound {
  const { scorecard, ...details } = saved
  const holes = { ...round?.holes }
  for (const savedHole of scorecard.holes) {
    const hole = holes[savedHole.number]
    // Saved on another phone, or this phone's own change arriving just now. If this phone has a
    // change of its own waiting, sending that finds out what to do.
    const isNews = !hole || savedHole.revision > hole.savedRevision
    if (!isNews || (hole && !isHoleSynced(hole))) continue
    holes[savedHole.number] = {
      ...fromSaved(savedHole),
      before: hole?.wasReplaced ? hole.before : [],
      wasReplaced: Boolean(hole?.wasReplaced),
    }
  }
  return {
    details,
    scorecardId: scorecard.id,
    holes,
    finished: scorecard.is_finished ? 'yes' : (round?.finished ?? 'no'),
  }
}

/** A hole after the API said what it has now. */
function withAnswer(hole: PhoneHole, answer: Schemas['SavedHole']): PhoneHole {
  const saved = fromSaved(answer)
  const isOurs = hole.unanswered.some(
    ({ revision, record }) =>
      revision === saved.revision && isSame(record, saved.record),
  )
  if (!isOurs) {
    // Another phone was first, and its version stays. Undo brings this one back.
    return { ...saved, before: [...hole.before, hole.record], wasReplaced: true }
  }
  return {
    ...hole,
    savedRevision: saved.revision,
    unanswered: hole.unanswered.filter(({ revision }) => revision > saved.revision),
  }
}

function fromSaved(hole: Schemas['SavedHole']): PhoneHole {
  const isCountOnly = hole.strokes.length === 0 && hole.is_complete
  return {
    record: {
      countOnly: isCountOnly ? hole.stroke_count : undefined,
      strokes: hole.strokes,
      putting: hole.putting ?? undefined,
    },
    revision: hole.revision,
    savedRevision: hole.revision,
    unanswered: [],
    before: [],
    wasReplaced: false,
  }
}

/** A hole on which nothing was recorded yet. */
export const NEW_HOLE: PhoneHole = {
  record: NOTHING,
  revision: 0,
  savedRevision: 0,
  unanswered: [],
  before: [],
  wasReplaced: false,
}
