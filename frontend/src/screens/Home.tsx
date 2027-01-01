import { useNavigate } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useLoaded } from '../api/useLoaded'
import { formatDate } from '../dates'
import { Button } from '../ui/forms'
import { Card, List, ListItem, Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import { holeCount } from './score'
import { SignOut } from './SignOut'

const loadRounds = () => api.GET('/rounds')

export function Home({ me }: { me: Schemas['Me'] }) {
  const navigate = useNavigate()
  const loaded = useLoaded(loadRounds)
  const rounds = loaded.data ?? []
  const open = rounds.filter((round) => !round.is_finished)
  const finished = rounds.filter((round) => round.is_finished)
  return (
    <Page title="Golf Journal">
      <Button look="main" onClick={() => navigate('/rounds/new')}>
        Start a Round
      </Button>
      <LoadStatus loaded={loaded} failure="Your Rounds could not be loaded." />
      <Rounds title="Still open:" rounds={open} describe={progress} />
      <Rounds title="History:" rounds={finished} describe={finalScore} />
      {rounds.length > 0 && <p>More:</p>}
      <List>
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
