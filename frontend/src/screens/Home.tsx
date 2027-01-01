import { useNavigate } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useLoaded } from '../api/useLoaded'
import { useOnline } from '../api/useOnline'
import { formatDate } from '../dates'
import { Button, ErrorAlert } from '../ui/forms'
import { Card, List, ListItem, Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import {
  areAllSynced,
  isFinished,
  isRoundSynced,
  unsyncedHoles,
  type PhoneRound,
} from './phoneRounds'
import { holeCount, scoreSoFar } from './score'
import { SignOut } from './SignOut'
import { usePhoneRounds } from './usePhoneRounds'
import { holesOf } from './useRound'

const loadRounds = () => api.GET('/rounds')

export function Home({ me }: { me: Schemas['Me'] }) {
  const navigate = useNavigate()
  const { phone, rounds: onPhone = {}, lostAt } = usePhoneRounds()
  const isOnline = useOnline()
  const allSynced = areAllSynced(onPhone)
  // Again once everything has synced, as the API then knows more, and when signal returns.
  const loaded = useLoaded(loadRounds, `${allSynced} ${isOnline}`)
  // Until the full list is there, those on this phone can already be opened.
  const rounds: RoundSummary[] =
    loaded.data?.map((round) => {
      const local = onPhone[round.id]
      return local && !isRoundSynced(local) ? summaryOf(local) : round
    }) ??
    Object.values(onPhone)
      .map(summaryOf)
      .sort((a, b) => b.played_on.localeCompare(a.played_on))
  /** What to add about a Round on this phone. Usually nothing. */
  const syncText = ({ id }: RoundSummary) =>
    onPhone[id] ? phoneText(onPhone[id]) : ''
  const open = rounds.filter((round) => !round.is_finished)
  const finished = rounds.filter((round) => round.is_finished)
  return (
    <Page title="Golf Journal">
      <Button look="main" onClick={() => navigate('/rounds/new')}>
        Start a Round
      </Button>
      {lostAt && (
        <ErrorAlert
          action={<Button onClick={() => phone.acknowledgeLoss()}>OK</Button>}
        >
          {`Your Scorecard at ${lostAt} was deleted on another phone. What was recorded here since is gone too.`}
        </ErrorAlert>
      )}
      {!loaded.data &&
        (isOnline ? (
          <LoadStatus
            loaded={loaded}
            failure="Your Rounds could not be loaded. Those on this phone still work."
          />
        ) : (
          <ErrorAlert>
            You have no signal. Only the Rounds on this phone are shown.
          </ErrorAlert>
        ))}
      <Rounds
        title="Still open:"
        rounds={open}
        describe={(round) => progress(round) + syncText(round)}
      />
      <Rounds
        title="History:"
        rounds={finished}
        describe={(round) => finalScore(round) + syncText(round)}
      />
      {rounds.length > 0 && <p>More:</p>}
      <List>
        <ListItem title="My Club Set" onClick={() => navigate('/club-set')} />
        <ListItem title="Courses" onClick={() => navigate('/courses')} />
        {me.is_admin && (
          <ListItem title="Admins" onClick={() => navigate('/admins')} />
        )}
      </List>
      <Card>Signed in as {me.name}</Card>
      <SignOut />
    </Page>
  )
}

type RoundSummary = Schemas['RoundSummary']

/** As the API would describe it once everything has synced. */
function summaryOf(round: PhoneRound): RoundSummary {
  const { id, course_name, played_on } = round.details
  const holes = holesOf(round)
  const { total, completed } = scoreSoFar(holes)
  return {
    id,
    course_name,
    played_on,
    hole_count: holes.length,
    holes_completed: completed,
    stroke_count: total,
    is_finished: isFinished(round),
  }
}

/** What the user should know about a Round before opening it. */
function phoneText(round: PhoneRound): string {
  const unsynced = unsyncedHoles(round)
  if (unsynced > 0) return `, ${holeCount(unsynced)} not synced yet`
  if (!isRoundSynced(round)) return ', not synced yet'
  const replaced = holesOf(round).find((hole) => hole.replaced)
  return replaced ? `, hole ${replaced.number} was changed elsewhere` : ''
}

/** Nothing if there are none. */
function Rounds({
  title,
  rounds,
  describe,
}: {
  title: string
  rounds: RoundSummary[]
  describe: (round: RoundSummary) => string
}) {
  const navigate = useNavigate()
  if (rounds.length === 0) return null
  return (
    <>
      <p>{title}</p>
      <List>
        {rounds.map((round) => (
          <ListItem
            key={round.id}
            title={round.course_name}
            detail={`${formatDate(round.played_on)}, ${describe(round)}`}
            onClick={() => navigate(`/rounds/${round.id}`)}
          />
        ))}
      </List>
    </>
  )
}

const progress = (round: RoundSummary) =>
  round.holes_completed === 0
    ? 'no holes completed yet'
    : `${round.holes_completed} of ${round.hole_count} holes, ${round.stroke_count} strokes`

function finalScore(round: RoundSummary): string {
  const missing = round.hole_count - round.holes_completed
  if (missing === round.hole_count) return 'all holes missing'
  const holes =
    missing === 0
      ? holeCount(round.hole_count)
      : `${holeCount(missing)} missing`
  return `${round.stroke_count} strokes, ${holes}`
}
