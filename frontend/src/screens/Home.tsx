import { useNavigate } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useLoaded } from '../api/useLoaded'
import { formatDate } from '../dates'
import { Button } from '../ui/forms'
import { Card, List, ListItem, Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import { SignOut } from './SignOut'

const loadRounds = () => api.GET('/rounds')

export function Home({ me }: { me: Schemas['Me'] }) {
  const navigate = useNavigate()
  const loaded = useLoaded(loadRounds)
  const rounds = loaded.data ?? []
  return (
    <Page title="Golf Journal">
      <Button look="main" onClick={() => navigate('/rounds/new')}>
        Start a Round
      </Button>
      <LoadStatus loaded={loaded} failure="Your Rounds could not be loaded." />
      {rounds.length > 0 && (
        <>
          <p>Your Rounds:</p>
          <List>
            {rounds.map((round) => (
              <ListItem
                key={round.id}
                title={round.course_name}
                detail={`${formatDate(round.played_on)}, ${progress(round)}`}
                onClick={() => navigate(`/rounds/${round.id}`)}
              />
            ))}
          </List>
          <p>More:</p>
        </>
      )}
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

const progress = (round: Schemas['RoundSummary']) =>
  round.holes_completed === 0
    ? 'no holes completed yet'
    : `${round.holes_completed} of ${round.hole_count} holes, ${round.stroke_count} strokes`
