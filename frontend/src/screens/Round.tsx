import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button, ErrorAlert } from '../ui/forms'
import { Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import { RoundClubSet } from './ClubSet'
import { isFinished, isRoundSynced } from './phoneRounds'
import { strokeCount } from './holeRecord'
import { RecordHole } from './RecordHole'
import { DeleteScorecard, FinishScorecard, Scorecard } from './Scorecard'
import { strokesText } from './score'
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
  /** A hole number, `clubs`, `finish`, `delete`, or nothing for the Scorecard. */
  part?: string
}) {
  const navigate = useNavigate()
  const {
    loaded,
    round,
    holes,
    record,
    undo,
    settle,
    changeClubSet,
    finish,
    isGone,
    deleteScorecard,
    storageFailed,
  } = useRound(id)
  /** The hole whose completion led to the open one. */
  const [justCompleted, setJustCompleted] = useState<number>()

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
  const open = (part: number | 'clubs' | 'finish' | 'delete') => {
    setJustCompleted(undefined)
    navigate(`/rounds/${id}/${part}`)
  }
  const finished = isFinished(round)
  const alerts = holes.flatMap(({ number, strokeCount: theirs = 0, replaced, isRefused }) => {
    if (replaced) {
      return (
        <ErrorAlert
          key={number}
          action={
            <>
              <Button onClick={() => settle(number, 'mine')}>Use mine</Button>
              <Button onClick={() => settle(number, 'theirs')}>OK</Button>
            </>
          }
        >
          {`Hole ${number} changed elsewhere: ${strokesText(theirs)}. Yours: ${strokeCount(replaced)}.`}
        </ErrorAlert>
      )
    }
    if (!isRefused) return []
    return (
      <ErrorAlert key={number}>
        {`Hole ${number} cannot be saved like this. Correct it, or record only the number of strokes.`}
      </ErrorAlert>
    )
  })
  if (storageFailed && !isRoundSynced(round)) {
    alerts.unshift(
      <ErrorAlert key="storage">
        This phone cannot store your holes. Keep the app open until they have synced.
      </ErrorAlert>,
    )
  }
  if (part === undefined) {
    return (
      <Scorecard
        round={round}
        holes={holes}
        alerts={alerts}
        onOpenHole={open}
        onChangeClubs={() => open('clubs')}
        onFinish={() => open('finish')}
        onDelete={() => open('delete')}
      />
    )
  }
  if (part === 'clubs') {
    return (
      <RoundClubSet
        saved={round.clubSet.names}
        onSave={(clubs) => {
          changeClubSet(clubs)
          openScorecard()
        }}
        onCancel={openScorecard}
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
  if (part === 'finish' && !finished) {
    return (
      <FinishScorecard
        holes={holes}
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
  const next = finished
    ? undefined
    : holes.slice(index + 1).find((hole) => !hole.isComplete)
  return (
    <RecordHole
      key={part}
      holes={holes}
      index={index}
      clubSet={round.clubSet.names}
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
        } else if (finished) {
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
