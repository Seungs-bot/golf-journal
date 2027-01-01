import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useLoaded } from '../api/useLoaded'
import { formatDate } from '../dates'
import { EntryScreen, StrokeCountKeys } from '../ui/entry'
import { Button, ErrorAlert } from '../ui/forms'
import { Card, Page, Table, TableRow } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'

/** A hole being played, with what is recorded on it. */
interface Hole {
  number: number
  par: number
  strokes?: number
  /** Why the last change to it was not saved. */
  problem?: string
}

/** How long to wait for an answer. Signal on a course can be too weak to fail outright. */
const SAVE_TIMEOUT_MS = 15_000

/** A Round: its Scorecard, or one hole of it if the address has a hole number. */
export function Round() {
  const { id = '', hole } = useParams()
  // The key keeps what is recorded in one Round out of the next.
  return <OpenRound key={id} id={id} openNumber={hole} />
}

function OpenRound({ id, openNumber }: { id: string; openNumber?: string }) {
  const navigate = useNavigate()
  const { loaded, holes, saveHole } = useRound(id)
  const round = loaded.data

  if (!round) {
    return (
      <Page title="Round" onBack={() => navigate('/')}>
        <LoadStatus loaded={loaded} failure="The Round could not be loaded." />
      </Page>
    )
  }
  const openHole = (number: number) => navigate(`/rounds/${id}/${number}`)
  if (openNumber === undefined) {
    return <Scorecard round={round} holes={holes} onOpenHole={openHole} />
  }
  const index = holes.findIndex((hole) => String(hole.number) === openNumber)
  if (index === -1) return <Navigate to={`/rounds/${id}`} replace />
  return (
    <HoleEntry
      key={openNumber}
      holes={holes}
      index={index}
      save={(strokes) => saveHole(holes[index].number, strokes)}
      onOpenHole={openHole}
      onOpenScorecard={() => navigate(`/rounds/${id}`)}
    />
  )
}

/** Loads a Round and saves its holes. */
function useRound(id: string) {
  const load = useCallback(
    () => api.GET('/rounds/{round_id}', { params: { path: { round_id: id } } }),
    [id],
  )
  const loaded = useLoaded(load)
  const round = loaded.data
  /** Holes saved since the Round was loaded, by number. */
  const [changes, setChanges] = useState<Record<number, Schemas['SavedHole']>>({})
  /** The last revision sent for each hole, whether or not it arrived. */
  const sent = useRef<Record<number, number>>({})
  /** Why holes were not saved, by number. Kept here, as the user may have left the hole. */
  const [problems, setProblems] = useState<Record<number, string | undefined>>(
    {},
  )

  const savedHole = (number: number) =>
    changes[number] ??
    round?.scorecard.holes.find((hole) => hole.number === number)

  const holes: Hole[] = (round?.holes ?? []).map(({ number, par }) => ({
    number,
    par,
    strokes: savedHole(number)?.stroke_count,
    problem: problems[number],
  }))

  /** Returns whether it was saved. If not, the hole then has a `problem`. */
  const saveHole = async (number: number, strokes: number): Promise<boolean> => {
    // A hole that seemed to fail may still arrive, so its revision is never used again.
    const revision =
      Math.max(savedHole(number)?.revision ?? 0, sent.current[number] ?? 0) + 1
    sent.current[number] = revision
    const report = (problem?: string) => {
      // The user may have changed the hole again meanwhile, and that change reports for itself.
      if (sent.current[number] === revision) {
        setProblems((problems) => ({ ...problems, [number]: problem }))
      }
    }
    report(undefined)
    try {
      const { data } = await api.PUT(
        '/scorecards/{scorecard_id}/holes/{number}',
        {
          params: { path: { scorecard_id: round!.scorecard.id, number } },
          body: { stroke_count: strokes, revision },
          signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
        },
      )
      if (data) {
        setChanges((changes) =>
          // Answers can arrive out of order too.
          (changes[number]?.revision ?? 0) > data.revision
            ? changes
            : { ...changes, [number]: data },
        )
        if (data.stroke_count === strokes) return true
        report(
          `Hole ${number} was already changed to ${data.stroke_count} elsewhere. To replace that, record it again.`,
        )
        return false
      }
    } catch {
      // Reported below, like any other failure.
    }
    report(
      `Hole ${number} is not saved. Check your signal, then record it again.`,
    )
    return false
  }

  return { loaded, holes, saveHole }
}

/** The total, and the score against the par of the holes recorded so far. */
function scoreSoFar(holes: Hole[]) {
  let total = 0
  let againstPar = 0
  let recorded = 0
  for (const { strokes, par } of holes) {
    if (strokes === undefined) continue
    total += strokes
    againstPar += strokes - par
    recorded += 1
  }
  return { total, againstPar, recorded }
}

function shortScore(holes: Hole[]): string {
  const { total, againstPar, recorded } = scoreSoFar(holes)
  if (recorded === 0) return ''
  const difference =
    againstPar > 0 ? `+${againstPar}` : againstPar < 0 ? `−${-againstPar}` : 'par'
  return `: ${total} (${difference})`
}

function longScore(holes: Hole[]): string {
  const { total, againstPar, recorded } = scoreSoFar(holes)
  if (recorded === 0) return 'No holes recorded yet'
  const difference =
    againstPar > 0
      ? `${againstPar} over par`
      : againstPar < 0
        ? `${-againstPar} under par`
        : 'level with par'
  return `${total} ${total === 1 ? 'stroke' : 'strokes'}, ${difference} after ${recorded} ${recorded === 1 ? 'hole' : 'holes'}`
}

function Scorecard({
  round,
  holes,
  onOpenHole,
}: {
  round: Schemas['SavedRound']
  holes: Hole[]
  onOpenHole: (number: number) => void
}) {
  const navigate = useNavigate()
  const next = holes.find((hole) => hole.strokes === undefined)
  return (
    <Page title={round.course_name} onBack={() => navigate('/')}>
      <p>
        {formatDate(round.played_on)}, {round.tee.name} Tee
      </p>
      {next && (
        <Button look="main" onClick={() => onOpenHole(next.number)}>
          Record hole {next.number}
        </Button>
      )}
      {holes.map(
        ({ number, problem }) =>
          problem && <ErrorAlert key={number}>{problem}</ErrorAlert>,
      )}
      <Card title={longScore(holes)}>
        <Table columns={['Hole', 'Par', 'Strokes']}>
          {holes.map(({ number, par, strokes }) => (
            <TableRow key={number} name={String(number)}>
              {par}
              <Button
                aria-label={
                  strokes === undefined
                    ? `Record hole ${number}`
                    : `Change hole ${number}, ${strokes} recorded`
                }
                onClick={() => onOpenHole(number)}
              >
                {strokes ?? '–'}
              </Button>
            </TableRow>
          ))}
        </Table>
      </Card>
    </Page>
  )
}

/** Records one hole as a Count-only Hole. */
function HoleEntry({
  holes,
  index,
  save,
  onOpenHole,
  onOpenScorecard,
}: {
  holes: Hole[]
  index: number
  /** Returns whether it was saved. */
  save: (strokes: number) => Promise<boolean>
  onOpenHole: (number: number) => void
  onOpenScorecard: () => void
}) {
  const [saving, setSaving] = useState(false)
  const { number, par, strokes, problem } = holes[index]
  const previous = holes[index - 1]
  const following = holes[index + 1]
  const open = useRef(false)
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  const select = async (chosen: number) => {
    setSaving(true)
    const saved = await save(chosen)
    // The user may have gone elsewhere meanwhile, and must not be pulled back.
    if (!open.current) return
    setSaving(false)
    if (!saved) return
    const next = holes
      .slice(index + 1)
      .find((hole) => hole.strokes === undefined)
    if (next) onOpenHole(next.number)
    else onOpenScorecard()
  }

  return (
    <EntryScreen
      title={`Hole ${number}, par ${par}`}
      detail={`Scorecard${shortScore(holes)}`}
      onDetail={onOpenScorecard}
      strokes={strokes}
      footer={
        <>
          <Button
            look="quiet"
            disabled={!previous || saving}
            onClick={() => onOpenHole(previous.number)}
          >
            {previous ? `‹ Hole ${previous.number}` : 'First hole'}
          </Button>
          <Button
            look="quiet"
            disabled={!following || saving}
            onClick={() => onOpenHole(following.number)}
          >
            {following ? `Hole ${following.number} ›` : 'Last hole'}
          </Button>
        </>
      }
    >
      {problem && <ErrorAlert>{problem}</ErrorAlert>}
      <StrokeCountKeys
        selected={strokes}
        disabled={saving}
        onSelect={select}
      />
    </EntryScreen>
  )
}
