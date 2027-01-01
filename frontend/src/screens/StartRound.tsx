import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, refusalText, type Schemas } from '../api/client'
import type { Loaded } from '../api/useLoaded'
import { useOnline } from '../api/useOnline'
import { clubCount, clubSetProblem, type ClubName } from '../clubs'
import { today } from '../dates'
import { Button, ErrorAlert, SelectField } from '../ui/forms'
import { Card, Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import { ChooseClubs } from './ClubSet'
import { CourseList } from './CourseList'
import { useCourse } from './useCourse'
import { usePhoneRounds } from './usePhoneRounds'
import { useSavedClubSet } from './useSavedClubSet'

const NEEDS_SIGNAL =
  'You have no signal. Starting a Round needs signal. After that you can record without it.'

type HolesPlayed = Schemas['RoundChoices']['holes_played']

/** The first step of starting a Round. */
export function ChooseCourse() {
  const navigate = useNavigate()
  const isOnline = useOnline()
  return (
    <Page title="Choose a Course" onBack={() => navigate('/')}>
      {isOnline ? (
        <CourseList onChoose={(id) => navigate(`/rounds/new/${id}`)} />
      ) : (
        <ErrorAlert>{NEEDS_SIGNAL}</ErrorAlert>
      )}
    </Page>
  )
}

/** The second step: which holes, from which Tee, and with which clubs. */
export function StartRound() {
  const navigate = useNavigate()
  const { phone } = usePhoneRounds()
  const { loaded } = useCourse()
  const clubSet = useSavedClubSet()
  const isOnline = useOnline()
  return (
    <Page title="Start a Round" onBack={() => navigate('/rounds/new')}>
      {!isOnline && <ErrorAlert>{NEEDS_SIGNAL}</ErrorAlert>}
      {(isOnline || loaded.data) && (
        <LoadStatus
          loaded={loaded}
          failure="The Course could not be loaded."
        />
      )}
      {loaded.data && (
        <StartForm
          course={loaded.data}
          clubSet={clubSet}
          isOnline={isOnline}
          onStarted={(round) => {
            phone.add(round)
            navigate(`/rounds/${round.id}/${round.holes[0].number}`, {
              replace: true,
            })
          }}
        />
      )}
    </Page>
  )
}

function StartForm({
  course,
  clubSet,
  isOnline,
  onStarted,
}: {
  course: Schemas['SavedCourse']
  /** The saved one. The Round can start before it has loaded, and uses it all the same. */
  clubSet: Loaded<ClubName[]>
  isOnline: boolean
  onStarted: (round: Schemas['SavedRound']) => void
}) {
  const { tees } = course
  const [holesPlayed, setHolesPlayed] = useState<HolesPlayed>('all')
  // The Tee decides the ratings, so it is never chosen silently when there are several.
  const [teeId, setTeeId] = useState(tees.length === 1 ? tees[0].id : '')
  const [teeMissing, setTeeMissing] = useState(false)
  /** The clubs for this Round, once the user wants others than the saved ones. */
  const [clubs, setClubs] = useState<ClubName[]>()
  const [starting, setStarting] = useState(false)
  const [failure, setFailure] = useState<string>()

  const start = async () => {
    setTeeMissing(!teeId)
    if (!teeId) return
    setStarting(true)
    setFailure(undefined)
    try {
      const { data, error } = await api.POST('/rounds', {
        body: {
          course_id: course.id,
          tee_id: teeId,
          holes_played: holesPlayed,
          played_on: today(),
          club_set: clubs,
        },
      })
      if (data) return onStarted(data)
      setFailure(
        refusalText(error) ??
          'The Round could not be started. Please try again.',
      )
    } catch {
      // No answer came, so it may have started. Starting again would make a second Round.
      setFailure(
        'The connection failed, so the Round may or may not have started. Look for it on the home screen before you start again.',
      )
    }
    setStarting(false)
  }

  return (
    <>
      <Card title={course.name}>
        {course.holes.length === 18 ? (
          <SelectField
            label="Holes"
            value={holesPlayed}
            onChange={(event) =>
              setHolesPlayed(event.target.value as HolesPlayed)
            }
          >
            <option value="all">18 holes</option>
            <option value="front_9">Front 9</option>
            <option value="back_9">Back 9</option>
          </SelectField>
        ) : (
          <p>{course.holes.length} holes</p>
        )}
        <SelectField
          label="Tee (Course Rating / Slope Rating)"
          value={teeId}
          onChange={(event) => {
            setTeeId(event.target.value)
            setTeeMissing(false)
          }}
          error={teeMissing ? 'Choose the Tee you are playing from.' : undefined}
        >
          {!teeId && <option value="">Choose a Tee</option>}
          {tees.map((tee) => (
            <option key={tee.id} value={tee.id}>
              {tee.name} ({tee.course_rating.toFixed(1)} / {tee.slope_rating})
            </option>
          ))}
        </SelectField>
      </Card>
      <Card title="Clubs for this Round">
        <LoadStatus
          loaded={clubSet}
          failure="Your Club Set could not be loaded. You can start anyway, and change clubs later."
        />
        {clubs ? (
          <>
            <p>Your saved Club Set stays the same.</p>
            <ChooseClubs chosen={clubs} onChange={setClubs} />
          </>
        ) : (
          clubSet.data && (
            <>
              <p>
                {clubCount(clubSet.data)}: {clubSet.data.join(', ')}
              </p>
              <Button onClick={() => setClubs(clubSet.data)}>Change clubs</Button>
            </>
          )
        )}
      </Card>
      {failure && <ErrorAlert>{failure}</ErrorAlert>}
      <Button
        look="main"
        disabled={starting || !isOnline || Boolean(clubs && clubSetProblem(clubs))}
        onClick={start}
      >
        {starting ? 'Starting…' : 'Start'}
      </Button>
    </>
  )
}
