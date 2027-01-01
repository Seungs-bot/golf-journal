import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { formatDate } from '../dates'
import { ConfirmPage } from '../ui/ConfirmPage'
import { Button } from '../ui/forms'
import { Card, Page, Table, TableRow } from '../ui/layout'
import { isFinished, isRoundSynced, unsyncedHoles, type PhoneRound } from './phoneRounds'
import { holeCount, longScore, missingHoles, missingHolesText } from './score'
import type { Hole } from './useRound'

const describe = ({ details: { played_on, tee } }: PhoneRound) =>
  `${formatDate(played_on)}, ${tee.name} Tee`

function unsyncedText(round: PhoneRound): string {
  const count = unsyncedHoles(round)
  const what =
    count === 0
      ? round.finished === 'waiting'
        ? 'That you finished is not synced yet.'
        : 'Your change of clubs is not synced yet.'
      : `${holeCount(count)} ${count === 1 ? 'is' : 'are'} not synced yet.`
  return `${what} Everything is safe on this phone, and syncs when the app is open and has signal.`
}

/** Every hole of a Scorecard, whether it is finished or not. */
export function Scorecard({
  round,
  holes,
  alerts,
  onOpenHole,
  onChangeClubs,
  onFinish,
  onDelete,
}: {
  round: PhoneRound
  holes: Hole[]
  /** ErrorAlerts about holes that are not as they were recorded. */
  alerts: ReactNode
  onOpenHole: (number: number) => void
  onChangeClubs: () => void
  /** Opens the summary first. */
  onFinish: () => void
  /** Asks first. */
  onDelete: () => void
}) {
  const navigate = useNavigate()
  const finished = isFinished(round)
  const missing = missingHoles(holes)
  const next = finished ? undefined : missing[0]
  return (
    <Page title={round.details.course_name} onBack={() => navigate('/')}>
      <p>{describe(round)}</p>
      {finished && (
        <p>
          {missing.length === 0
            ? 'Finished'
            : `Finished with ${holeCount(missing.length)} missing, so it does not count towards handicaps. You can still add them.`}
        </p>
      )}
      {next && (
        <Button look="main" onClick={() => onOpenHole(next.number)}>
          {next.strokeCount === undefined ? 'Record' : 'Continue'} hole {next.number}
        </Button>
      )}
      {alerts}
      {!isRoundSynced(round) && <p>{unsyncedText(round)}</p>}
      <HolesCard holes={holes} flagMissing={finished} onOpenHole={onOpenHole} />
      {!finished && (
        <Button look={next ? 'plain' : 'main'} onClick={onFinish}>
          Finish
        </Button>
      )}
      <Button onClick={onChangeClubs}>Change clubs</Button>
      <Button onClick={onDelete}>Delete Scorecard</Button>
    </Page>
  )
}

/** The summary before finishing. That is allowed with holes missing, and without signal. */
export function FinishScorecard({
  holes,
  alerts,
  onOpenHole,
  onConfirm,
  onCancel,
}: {
  holes: Hole[]
  alerts: ReactNode
  onOpenHole: (number: number) => void
  onConfirm: () => void
  onCancel: () => void
}) {
  const missingText = missingHolesText(holes)
  return (
    <ConfirmPage
      title="Finish Scorecard"
      action={missingText ? 'Finish with holes missing' : 'Finish'}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        {missingText
          ? `${missingText} A Scorecard with holes missing does not count towards handicaps.`
          : 'Every hole is complete.'}{' '}
        You can still change it after finishing.
      </p>
      {alerts}
      <HolesCard holes={holes} flagMissing onOpenHole={onOpenHole} />
    </ConfirmPage>
  )
}

export function DeleteScorecard({
  round,
  holes,
  onConfirm,
  onCancel,
}: {
  round: PhoneRound
  holes: Hole[]
  onConfirm: () => Promise<boolean>
  onCancel: () => void
}) {
  return (
    <ConfirmPage
      title="Delete Scorecard"
      action="Delete for good"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <Card title={round.details.course_name}>
        <p>{describe(round)}</p>
        <p>{longScore(holes)}</p>
        <p>
          Everything you recorded in this Round will be deleted. This cannot be
          undone. Nobody else&rsquo;s Scorecard is affected.
        </p>
      </Card>
    </ConfirmPage>
  )
}

/** The score, then each hole with a button that opens it. */
function HolesCard({
  holes,
  flagMissing,
  onOpenHole,
}: {
  holes: Hole[]
  /** Say which holes are missing. Leave out while there is no reason to expect them yet. */
  flagMissing: boolean
  onOpenHole: (number: number) => void
}) {
  const strokesText = ({ strokeCount, isComplete }: Hole) => {
    if (isComplete) return String(strokeCount)
    if (strokeCount === undefined) return flagMissing ? 'Missing' : '–'
    return flagMissing ? `Missing, ${strokeCount} so far` : `${strokeCount} so far`
  }
  return (
    <Card title={longScore(holes)}>
      <Table columns={['Hole', 'Par', 'Strokes']}>
        {holes.map((hole) => {
          const { number, par, strokeCount, isComplete, isSynced } = hole
          const unsynced = isSynced ? '' : ', not synced yet'
          const label =
            strokeCount === undefined
              ? `Record hole ${number}`
              : isComplete
                ? `Change hole ${number}, ${strokeCount} recorded`
                : `Continue hole ${number}, ${strokeCount} so far`
          return (
            <TableRow key={number} name={String(number)}>
              {par}
              <Button
                aria-label={label + unsynced}
                onClick={() => onOpenHole(number)}
              >
                {strokesText(hole) + unsynced}
              </Button>
            </TableRow>
          )
        })}
      </Table>
    </Card>
  )
}
