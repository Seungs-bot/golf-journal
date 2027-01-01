import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, type Schemas } from '../api/client'
import { today } from '../dates'
import { Button, ErrorAlert, SelectField } from '../ui/forms'
import { Card, Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import { CourseList } from './CourseList'
import { useCourse } from './useCourse'

type HolesPlayed = Schemas['RoundChoices']['holes_played']

/** The first step of starting a Round. */
export function ChooseCourse() {
  const navigate = useNavigate()
  return (
    <Page title="Choose a Course" onBack={() => navigate('/')}>
      <CourseList onChoose={(id) => navigate(`/rounds/new/${id}`)} />
    </Page>
  )
}

/** The second step: which holes, and from which Tee. */
export function StartRound() {
  const navigate = useNavigate()
  const { loaded } = useCourse()
  return (
    <Page title="Start a Round" onBack={() => navigate('/rounds/new')}>
      <LoadStatus loaded={loaded} failure="The Course could not be loaded." />
      {loaded.data && (
        <StartForm
          course={loaded.data}
          onStarted={({ id, holes }) =>
            navigate(`/rounds/${id}/${holes[0].number}`, { replace: true })
          }
        />
      )}
    </Page>
  )
}

function StartForm({
  course,
  onStarted,
}: {
  course: Schemas['SavedCourse']
  onStarted: (round: Schemas['SavedRound']) => void
}) {
  const { tees } = course
  const [holesPlayed, setHolesPlayed] = useState<HolesPlayed>('all')
  // The Tee decides the ratings, so it is never chosen silently when there are several.
  const [teeId, setTeeId] = useState(tees.length === 1 ? tees[0].id : '')
  const [teeMissing, setTeeMissing] = useState(false)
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
        },
      })
      if (data) return onStarted(data)
      const detail: Schemas['ValidationError'][] | string | undefined =
        error?.detail
      setFailure(
        typeof detail === 'string'
          ? detail
          : 'The Round could not be started. Please try again.',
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
      {failure && <ErrorAlert>{failure}</ErrorAlert>}
      <Button look="main" disabled={starting} onClick={start}>
        {starting ? 'Starting…' : 'Start'}
      </Button>
    </>
  )
}
