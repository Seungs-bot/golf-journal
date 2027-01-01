import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button, ErrorAlert } from '../ui/forms'
import { Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import { RecordHole } from './RecordHole'
import { DeleteScorecard, FinishScorecard, Scorecard } from './Scorecard'
import { useRound } from './useRound'

/** A Round: its Scorecard, or the part of it that the address names. */
export function Round() {
  const { id = '', part } = useParams()
  // The key keeps what is recorded in one Round out of the next.
  return <OpenRound key={id} id={id} part={part} />
}

function OpenRound({
  id,
  part,
}: {
  id: string
  /** A hole number, `finish`, `delete`, or nothing for the Scorecard. */
  part?: string
}) {
  const navigate = useNavigate()
  const {
    loaded,
    holes,
    record,
    undo,
    problems,
    resolve,
    isSaving,
    isFinished,
    finish,
    isGone,
    deleteScorecard,
  } = useRound(id)
  /** The hole whose completion led to the open one. */
  const [justCompleted, setJustCompleted] = useState<number>()
  const round = loaded.data

  if (isGone) return <Navigate to="/" replace />
  if (!round) {
    return (
      <Page title="Round" onBack={() => navigate('/')}>
        <LoadStatus loaded={loaded} failure="The Round could not be loaded." />
      </Page>
    )
  }
  const openScorecard = () => {
    setJustCompleted(undefined)
    navigate(`/rounds/${id}`)
  }
  const open = (part: number | 'finish' | 'delete') => {
    setJustCompleted(undefined)
    navigate(`/rounds/${id}/${part}`)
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
  if (part === undefined) {
    return (
      <Scorecard
        round={round}
        holes={holes}
        isFinished={isFinished}
        alerts={alerts}
        onOpenHole={open}
        onFinish={() => open('finish')}
        onDelete={() => open('delete')}
      />
    )
  }
  if (part === 'delete') {
    return (
      <DeleteScorecard
        round={round}
        holes={holes}
        onConfirm={deleteScorecard}
        onCancel={openScorecard}
      />
    )
  }
  if (part === 'finish' && !isFinished) {
    return (
      <FinishScorecard
        holes={holes}
        isSaving={isSaving}
        hasFailed={problems.some(({ kind }) => kind === 'failed')}
        alerts={alerts}
        onOpenHole={open}
        onConfirm={finish}
        onCancel={openScorecard}
      />
    )
  }
  const index = holes.findIndex((hole) => String(hole.number) === part)
  if (index === -1) return <Navigate to={`/rounds/${id}`} replace />
  // On a finished Scorecard the user came to correct one hole, not to play on.
  const next = isFinished
    ? undefined
    : holes.slice(index + 1).find((hole) => !hole.isComplete)
  return (
    <RecordHole
      key={part}
      holes={holes}
      index={index}
      justCompleted={holes.find((hole) => hole.number === justCompleted)}
      next={next}
      // There is room for one.
      alert={alerts[0]}
      onRecord={record}
      onUndo={undo}
      onComplete={() => {
        if (next) {
          open(next.number)
          setJustCompleted(holes[index].number)
        } else if (isFinished) {
          openScorecard()
        } else {
          open('finish')
        }
      }}
      onOpenHole={open}
      onOpenScorecard={openScorecard}
    />
  )
}
