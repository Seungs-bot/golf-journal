import { useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import type { Schemas } from '../api/client'
import { formatDate } from '../dates'
import { Button, ErrorAlert } from '../ui/forms'
import { Card, Page, Table, TableRow } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import { RecordHole } from './RecordHole'
import { longScore } from './score'
import { useRound, type Hole } from './useRound'

/** A Round: its Scorecard, or one hole of it if the address has a hole number. */
export function Round() {
  const { id = '', hole } = useParams()
  // The key keeps what is recorded in one Round out of the next.
  return <OpenRound key={id} id={id} openNumber={hole} />
}

function OpenRound({ id, openNumber }: { id: string; openNumber?: string }) {
  const navigate = useNavigate()
  const { loaded, holes, record, undo, problems, resolve } = useRound(id)
  /** The hole whose completion led to the open one. */
  const [finished, setFinished] = useState<number>()
  const round = loaded.data

  if (!round) {
    return (
      <Page title="Round" onBack={() => navigate('/')}>
        <LoadStatus loaded={loaded} failure="The Round could not be loaded." />
      </Page>
    )
  }
  const openScorecard = () => {
    setFinished(undefined)
    navigate(`/rounds/${id}`)
  }
  const openHole = (number: number) => {
    setFinished(undefined)
    navigate(`/rounds/${id}/${number}`)
  }
  const alerts = problems.map((problem) => (
    <ErrorAlert
      key={problem.number}
      action={
        <Button disabled={problem.saving} onClick={() => resolve(problem)}>
          {problem.saving
            ? 'Saving…'
            : problem.kind === 'failed'
              ? 'Save again'
              : 'OK'}
        </Button>
      }
    >
      {problem.message}
    </ErrorAlert>
  ))
  if (openNumber === undefined) {
    return (
      <Scorecard
        round={round}
        holes={holes}
        alerts={alerts}
        onOpenHole={openHole}
      />
    )
  }
  const index = holes.findIndex((hole) => String(hole.number) === openNumber)
  if (index === -1) return <Navigate to={`/rounds/${id}`} replace />
  const next = holes.slice(index + 1).find((hole) => !hole.isComplete)
  return (
    <RecordHole
      key={openNumber}
      holes={holes}
      index={index}
      finished={holes.find((hole) => hole.number === finished)}
      next={next}
      // There is room for one.
      alert={alerts[0]}
      onRecord={record}
      onUndo={undo}
      onComplete={() => {
        if (!next) return openScorecard()
        openHole(next.number)
        setFinished(holes[index].number)
      }}
      onOpenHole={openHole}
      onOpenScorecard={openScorecard}
    />
  )
}

function Scorecard({
  round,
  holes,
  alerts,
  onOpenHole,
}: {
  round: Schemas['SavedRound']
  holes: Hole[]
  /** ErrorAlerts about holes that were not saved as recorded. */
  alerts: ReactNode
  onOpenHole: (number: number) => void
}) {
  const navigate = useNavigate()
  const next = holes.find((hole) => !hole.isComplete)
  return (
    <Page title={round.course_name} onBack={() => navigate('/')}>
      <p>
        {formatDate(round.played_on)}, {round.tee.name} Tee
      </p>
      {next && (
        <Button look="main" onClick={() => onOpenHole(next.number)}>
          {next.strokeCount === undefined ? 'Record' : 'Continue'} hole {next.number}
        </Button>
      )}
      {alerts}
      <Card title={longScore(holes)}>
        <Table columns={['Hole', 'Par', 'Strokes']}>
          {holes.map(({ number, par, strokeCount, isComplete }) => (
            <TableRow key={number} name={String(number)}>
              {par}
              <Button
                aria-label={
                  strokeCount === undefined
                    ? `Record hole ${number}`
                    : isComplete
                      ? `Change hole ${number}, ${strokeCount} recorded`
                      : `Continue hole ${number}, ${strokeCount} so far`
                }
                onClick={() => onOpenHole(number)}
              >
                {strokeCount === undefined
                  ? '–'
                  : isComplete
                    ? strokeCount
                    : `${strokeCount} so far`}
              </Button>
            </TableRow>
          ))}
        </Table>
      </Card>
    </Page>
  )
}
