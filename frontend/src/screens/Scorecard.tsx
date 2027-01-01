import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import type { Schemas } from '../api/client'
import { formatDate } from '../dates'
import { ConfirmPage } from '../ui/ConfirmPage'
import { Button } from '../ui/forms'
import { Card, Page, Table, TableRow } from '../ui/layout'
import { holeCount, longScore, missingHoles, missingHolesText } from './score'
import type { Hole } from './useRound'

type SavedRound = Schemas['SavedRound']

const describe = ({ played_on, tee }: SavedRound) =>
  `${formatDate(played_on)}, ${tee.name} Tee`

/** Every hole of a Scorecard, whether it is finished or not. */
export function Scorecard({
  round,
  holes,
  isFinished,
  alerts,
  onOpenHole,
  onFinish,
  onDelete,
}: {
  round: SavedRound
  holes: Hole[]
  isFinished: boolean
  /** ErrorAlerts about holes that were not saved as recorded. */
  alerts: ReactNode
  onOpenHole: (number: number) => void
  /** Opens the summary first. */
  onFinish: () => void
  /** Asks first. */
  onDelete: () => void
}) {
  const navigate = useNavigate()
  const missing = missingHoles(holes)
  const next = isFinished ? undefined : missing[0]
  return (
    <Page title={round.course_name} onBack={() => navigate('/')}>
      <p>{describe(round)}</p>
      {isFinished && (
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
      <HolesCard holes={holes} flagMissing={isFinished} onOpenHole={onOpenHole} />
      {!isFinished && (
        <Button look={next ? 'plain' : 'main'} onClick={onFinish}>
          Finish
        </Button>
      )}
      <Button onClick={onDelete}>Delete Scorecard</Button>
    </Page>
  )
}

/** The summary before finishing. Finishing is allowed with holes missing. */
export function FinishScorecard({
  holes,
  isSaving,
  hasFailed,
  alerts,
  onOpenHole,
  onConfirm,
  onCancel,
}: {
  holes: Hole[]
  /** A hole is still on its way. Finishing waits, as the user may leave straight after. */
  isSaving: boolean
  /** A hole could not be saved, which `alerts` say. It has to be saved first. */
  hasFailed: boolean
  alerts: ReactNode
  onOpenHole: (number: number) => void
  onConfirm: () => Promise<boolean>
  onCancel: () => void
}) {
  const missingText = missingHolesText(holes)
  const action = missingText ? 'Finish with holes missing' : 'Finish'
  return (
    <ConfirmPage
      title="Finish Scorecard"
      action={isSaving ? 'Saving…' : action}
      disabled={isSaving || hasFailed}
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
  round: SavedRound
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
      <Card title={round.course_name}>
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
    if (isComplete) return strokeCount
    if (strokeCount === undefined) return flagMissing ? 'Missing' : '–'
    return flagMissing ? `Missing, ${strokeCount} so far` : `${strokeCount} so far`
  }
  return (
    <Card title={longScore(holes)}>
      <Table columns={['Hole', 'Par', 'Strokes']}>
        {holes.map((hole) => {
          const { number, par, strokeCount, isComplete } = hole
          return (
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
                {strokesText(hole)}
              </Button>
            </TableRow>
          )
        })}
      </Table>
    </Card>
  )
}
