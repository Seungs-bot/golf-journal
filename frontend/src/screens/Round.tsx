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
}

/** How long to wait for an answer. Signal on a course can be too weak to fail outright. */
const SAVE_TIMEOUT_MS = 15_000

/** A Round: its Scorecard, or one hole of it if the address has a hole number. */
export function Round() {
  const navigate = useNavigate()
  const { id = '', hole: openNumber } = useParams()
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

  const savedHole = (number: number) =>
    changes[number] ??
    round?.scorecard.holes.find((hole) => hole.number === number)

  const holes: Hole[] = (round?.holes ?? []).map(({ number, par }) => ({
    number,
    par,
    strokes: savedHole(number)?.stroke_count,
  }))

  /** Returns what went wrong, if anything. */
  const saveHole = async (
    number: number,
    strokes: number,
  ): Promise<string | undefined> => {
    // A hole that seemed to fail may still arrive, so its revision is never used again.
    const revision =
      Math.max(savedHole(number)?.revision ?? 0, sent.current[number] ?? 0) + 1
    sent.current[number] = revision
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
        setChanges((changes) => ({ ...changes, [number]: data }))
        return data.stroke_count === strokes
          ? undefined
          : `This hole was already changed to ${data.stroke_count} elsewhere. Tap the number again to replace that.`
      }
    } catch {
      // Reported below, like any other failure.
    }
    return 'Not saved. Check your signal, then tap the number again.'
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
  save: (strokes: number) => Promise<string | undefined>
  onOpenHole: (number: number) => void
  onOpenScorecard: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string>()
  const { number, par, strokes } = holes[index]
  const previous = holes[index - 1]
  const following = holes[index + 1]
  const open = useRef(false)
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  const select = async (strokes: number) => {
    setSaving(true)
    setProblem(undefined)
    const problem = await save(strokes)
    // The user may have gone elsewhere meanwhile, and must not be pulled back.
    if (!open.current) return
    setSaving(false)
    setProblem(problem)
    if (problem) return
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
