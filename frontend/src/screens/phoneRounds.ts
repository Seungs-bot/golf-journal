import { createStore, del, entries, update } from 'idb-keyval'
import { api, refusalText, type Schemas } from '../api/client'
import { auth } from '../auth'
import { STANDARD_CLUB_SET, type ClubName } from '../clubs'
import { isSame, NOTHING, withoutLastEntry, type HoleRecord } from './holeRecord'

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
  /** What was recorded here before another phone's version replaced it, until the user chose. */
  replaced?: HoleRecord
  /** The API would not take it like this. It is tried again, but probably has to be corrected. */
  isRefused: boolean
}

/** A hole on which nothing was recorded yet. */
export const NEW_HOLE: PhoneHole = {
  record: NOTHING,
  revision: 0,
  savedRevision: 0,
  unanswered: [],
  before: [],
  isRefused: false,
}

/** The clubs the Player has in a Round, as on this phone. */
interface PhoneClubSet {
  names: ClubName[]
  /** `false` while the API may not know of the last change here. */
  isSynced: boolean
}

/** A Round that was opened on this phone, with the user's Scorecard. */
export interface PhoneRound {
  details: Omit<SavedRound, 'scorecard'>
  scorecardId: string
  /** Only those with something recorded, or undone. */
  holes: Record<number, PhoneHole>
  clubSet: PhoneClubSet
  /** `waiting` means finished here, but the API does not know yet. */
  finished: 'no' | 'waiting' | 'yes'
}

interface State {
  /** By id. `undefined` until they are read from the phone. */
  rounds?: Record<string, PhoneRound>
  /** Ids of Rounds in which the user's Scorecard turned out to be deleted. */
  gone: string[]
  /** The Course of a Scorecard that was deleted elsewhere before everything here had synced. */
  lostAt?: string
  /** The phone refused to store something, so it is lost if the app closes before it syncs. */
  storageFailed: boolean
}

const RETRY_MS = 30_000

/** What the API says, word for word, about a Scorecard that was deleted. */
const DELETED = ['This Scorecard does not exist.', 'This Round does not exist.']

/** One entry for each user and Round. */
const storage = createStore('golf-journal', 'rounds')

/** Everyone's Rounds on this phone, by user and Round. */
async function storedRounds(): Promise<[string, PhoneRound][]> {
  const stored = await entries<string, PhoneRound>(storage)
  return stored.map(([key, round]) => [key, withClubSet(round)])
}

/** Adds what is missing from a Round stored before there were Club Sets. */
const withClubSet = (round: PhoneRound): PhoneRound => ({
  ...round,
  clubSet: round.clubSet ?? { names: STANDARD_CLUB_SET, isSynced: true },
})

const isSameClubSet = (a: PhoneClubSet, b: PhoneClubSet) =>
  a.names.join() === b.names.join()

export const isHoleSynced = (hole: PhoneHole) =>
  hole.revision === hole.savedRevision

export const unsyncedHoles = ({ holes }: PhoneRound) =>
  Object.values(holes).filter((hole) => !isHoleSynced(hole)).length

export const isRoundSynced = (round: PhoneRound) =>
  round.finished !== 'waiting' &&
  round.clubSet.isSynced &&
  unsyncedHoles(round) === 0

export const areAllSynced = (rounds: Record<string, PhoneRound> = {}) =>
  Object.values(rounds).every(isRoundSynced)

/** Whether the user finished their Scorecard, even if only this phone knows. */
export const isFinished = (round: PhoneRound) => round.finished !== 'no'

/** Whether anyone's changes on this phone still have to sync, even if signed out. */
export async function hasUnsyncedRounds(): Promise<boolean> {
  return !areAllSynced(Object.fromEntries(await storedRounds()))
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
      // The app can be open twice, so the other one may have recorded something meanwhile.
      if (document.visibilityState === 'visible') void this.read().then(sync)
    }
    this.isRunning = true
    sync()
    // Asks the phone not to clear its storage when it runs out of space.
    navigator.storage?.persist?.().catch(() => undefined)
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

  /**
   * Puts a Round from the API on the phone, without losing what has not synced.
   * `asked` is the Club Set here when the API was asked.
   */
  add(saved: SavedRound, asked?: PhoneClubSet): void {
    void this.write(saved.id, (round) => withSaved(round, saved, asked))
  }

  /** Gets a Round from the API again, and puts it on the phone. */
  async refresh(id: string): Promise<{ data?: SavedRound }> {
    await this.ready
    const asked = this.state.rounds?.[id]?.clubSet
    const { data, error, response } = await api.GET('/rounds/{round_id}', {
      params: { path: { round_id: id } },
    })
    if (data && !this.state.gone.includes(id)) this.add(data, asked)
    if (await this.isDeleted(response, error)) this.forgetDeleted(id)
    return { data }
  }

  record(id: string, number: number, record: HoleRecord): void {
    const hole = this.hole(id, number)
    this.changeHole(id, number, { record, before: [...hole.before, hole.record] })
  }

  /** Takes back the last change to a hole, or its last entry if that is not known. */
  undo(id: string, number: number): void {
    const { before, record } = this.hole(id, number)
    this.changeHole(id, number, {
      record: before.at(-1) ?? withoutLastEntry(record),
      before: before.slice(0, -1),
    })
  }

  /** After another phone's version replaced the one recorded here: which one stays. */
  settle(id: string, number: number, choice: 'theirs' | 'mine'): void {
    const hole = this.hole(id, number)
    if (choice === 'mine' && hole.replaced) this.record(id, number, hole.replaced)
    const settled = { ...this.hole(id, number), replaced: undefined }
    void this.setHole(id, number, settled)
  }

  /** Stops mentioning a Scorecard that was deleted elsewhere. */
  acknowledgeLoss(): void {
    this.setState({ lostAt: undefined })
  }

  /** Strokes keep their club, even if it is no longer in the set. */
  changeClubSet(id: string, names: ClubName[]): void {
    void this.update(id, (round) => ({
      ...round,
      clubSet: { names, isSynced: false },
    })).then(() => this.sync())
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
      const { id, round, part } = next
      const { error, response } =
        part === 'finished'
          ? await this.sendFinished(id, round)
          : part === 'clubs'
            ? await this.sendClubSet(id, round)
            : await this.sendHole(id, round, part)
      if (response.ok) continue
      if (await this.isDeleted(response, error)) this.forgetDeleted(id)
      else if (response.status === 422 && typeof part === 'number') {
        refused.add(round.holes[part].record)
        await this.markRefused(id, part, round.holes[part])
      } else return
    }
  }

  /** A hole's number, or else the Club Set, or once all holes have synced, that it is finished. */
  private nextToSend(
    refused: Set<HoleRecord>,
  ): { id: string; round: PhoneRound; part: number | 'clubs' | 'finished' } | undefined {
    for (const [id, round] of Object.entries(this.state.rounds ?? {})) {
      for (const [number, hole] of Object.entries(round.holes)) {
        if (isHoleSynced(hole) || refused.has(hole.record)) continue
        return { id, round, part: Number(number) }
      }
      if (!round.clubSet.isSynced) return { id, round, part: 'clubs' }
      if (round.finished === 'waiting' && unsyncedHoles(round) === 0) {
        return { id, round, part: 'finished' }
      }
    }
  }

  private async sendClubSet(id: string, { scorecardId, clubSet: sent }: PhoneRound) {
    const answer = await api.PUT('/scorecards/{scorecard_id}/club-set', {
      params: { path: { scorecard_id: scorecardId } },
      body: sent.names,
    })
    if (answer.response.ok) {
      // It may have changed meanwhile.
      await this.update(id, (round) =>
        isSameClubSet(round.clubSet, sent)
          ? { ...round, clubSet: { ...sent, isSynced: true } }
          : round,
      )
    }
    return answer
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

  /** Unless it was corrected meanwhile. */
  private async markRefused(id: string, number: number, sent: PhoneHole) {
    const now = this.hole(id, number)
    if (now.revision !== sent.revision) return
    await this.setHole(id, number, { ...now, isRefused: true })
  }

  /**
   * Whether the API says that the user has no such Scorecard. Nothing may be thrown away because
   * of some other 404, or because someone else has signed in meanwhile.
   */
  private async isDeleted(
    response: Response,
    error: Parameters<typeof refusalText>[0],
  ): Promise<boolean> {
    const isSure = DELETED.includes(refusalText(error) ?? '')
    if (response.status !== 404 || !isSure) return false
    const { data } = await auth.getSession()
    return data.session?.user.id === this.userId
  }

  /** Takes over what is stored on the phone, where that is newer. */
  private async read(): Promise<void> {
    let stored: [string, PhoneRound][] = []
    try {
      stored = await storedRounds()
    } catch {
      this.setState({ storageFailed: true })
    }
    const rounds = { ...this.state.rounds }
    for (const [key, round] of stored) {
      const { id } = round.details
      if (key !== this.key(id) || this.state.gone.includes(id)) continue
      rounds[id] = rounds[id] ? withStored(rounds[id], round) : round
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

  private hole(id: string, number: number): PhoneHole {
    return this.state.rounds?.[id]?.holes[number] ?? NEW_HOLE
  }

  private changeHole(
    id: string,
    number: number,
    change: Pick<PhoneHole, 'record' | 'before'>,
  ): void {
    const hole = this.hole(id, number)
    // A change that seemed to fail may still arrive, so its revision is never used again.
    const revision = hole.revision + 1
    void this.setHole(id, number, {
      ...hole,
      ...change,
      revision,
      isRefused: false,
    }).then(() => this.sync())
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
        (stored) => change(stored ? withClubSet(stored) : before),
        storage,
      )
    } catch {
      this.setState({ storageFailed: true })
    }
  }

  /** The Scorecard was deleted elsewhere. The user should know if that lost something. */
  private forgetDeleted(id: string): void {
    const round = this.state.rounds?.[id]
    if (round && !isRoundSynced(round)) {
      this.setState({ lostAt: round.details.course_name })
    }
    this.forget(id)
  }

  private forget(id: string): void {
    const { [id]: _, ...rounds } = this.state.rounds ?? {}
    this.setState({ rounds, gone: [...this.state.gone, id] })
    del(this.key(id), storage).catch(() => undefined)
  }
}

/** A Round as this open app has it, with what another one on this phone stored since. */
function withStored(round: PhoneRound, stored: PhoneRound): PhoneRound {
  const holes = { ...round.holes }
  for (const [key, hole] of Object.entries(stored.holes)) {
    const number = Number(key)
    const mine = holes[number] ?? NEW_HOLE
    const isNewer =
      hole.revision > mine.revision ||
      (hole.revision === mine.revision && hole.savedRevision > mine.savedRevision)
    if (isNewer) holes[number] = hole
  }
  const finished = round.finished === 'no' ? stored.finished : round.finished
  const clubSet = round.clubSet.isSynced ? stored.clubSet : round.clubSet
  return { ...round, holes, clubSet, finished }
}

function withSaved(
  round: PhoneRound | undefined,
  saved: SavedRound,
  asked?: PhoneClubSet,
): PhoneRound {
  const { scorecard, ...details } = saved
  const mine = round?.clubSet
  // If a change had not synced when the API was asked, its answer may be from before that.
  const isCurrent =
    !mine || (mine.isSynced && (!asked || (asked.isSynced && isSameClubSet(mine, asked))))
  const holes = { ...round?.holes }
  for (const savedHole of scorecard.holes) {
    const hole = holes[savedHole.number]
    // Saved on another phone, or this phone's own change arriving just now. If this phone has a
    // change of its own waiting, sending that finds out what to do.
    const isNews = !hole || savedHole.revision > hole.savedRevision
    if (!isNews || (hole && !isHoleSynced(hole))) continue
    holes[savedHole.number] = { ...fromSaved(savedHole), replaced: hole?.replaced }
  }
  return {
    details,
    scorecardId: scorecard.id,
    holes,
    clubSet: isCurrent ? { names: scorecard.club_set, isSynced: true } : mine,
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
    // Another phone was first, and its version stays. The user can still choose this one.
    return { ...saved, replaced: hole.record }
  }
  return {
    ...hole,
    savedRevision: saved.revision,
    isRefused: false,
    unanswered: hole.unanswered.filter(({ revision }) => revision > saved.revision),
  }
}

function fromSaved(hole: Schemas['SavedHole']): PhoneHole {
  const isCountOnly = hole.strokes.length === 0 && hole.is_complete
  return {
    ...NEW_HOLE,
    record: {
      countOnly: isCountOnly ? hole.stroke_count : undefined,
      strokes: hole.strokes,
      putting: hole.putting ?? undefined,
    },
    revision: hole.revision,
    savedRevision: hole.revision,
  }
}
