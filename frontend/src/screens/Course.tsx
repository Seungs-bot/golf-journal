import { Fragment, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api, type Schemas } from '../api/client'
import { LoadStatus } from '../api/LoadStatus'
import { useLoaded } from '../api/useLoaded'
import { Button } from '../ui/forms'
import { Card, Page, Table, TableRow } from '../ui/layout'
import { CourseForm } from './CourseForm'

function useCourse() {
  const { id = '' } = useParams()
  const load = useCallback(
    () => api.GET('/courses/{course_id}', { params: { path: { course_id: id } } }),
    [id],
  )
  return { id, loaded: useLoaded(load) }
}

export function Course({ isAdmin }: { isAdmin: boolean }) {
  const navigate = useNavigate()
  const { id, loaded } = useCourse()
  const course = loaded.data
  return (
    <Page title={course?.name ?? 'Course'} onBack={() => navigate('/courses')}>
      <LoadStatus loaded={loaded} failure="The Course could not be loaded." />
      {course && (
        <>
          <p>
            Official, {course.holes.length} holes, par{' '}
            {course.holes.reduce((total, hole) => total + hole.par, 0)}
          </p>
          <Card title="Tees">
            <Table columns={['Tee', 'Course Rating', 'Slope Rating']}>
              {course.tees.map(({ id, name, men, women }) => (
                <Fragment key={id}>
                  {men && <RatingRow name={`${name}, men`} ratings={men} />}
                  {women && (
                    <RatingRow name={`${name}, women`} ratings={women} />
                  )}
                </Fragment>
              ))}
            </Table>
          </Card>
          <Card title="Holes">
            <Table columns={['Hole', 'Par', 'Stroke index']}>
              {course.holes.map((hole, i) => (
                <TableRow key={i} name={String(i + 1)}>
                  {hole.par}
                  {hole.stroke_index}
                </TableRow>
              ))}
            </Table>
          </Card>
          {isAdmin && (
            <Button look="main" onClick={() => navigate(`/courses/${id}/edit`)}>
              Edit
            </Button>
          )}
        </>
      )}
    </Page>
  )
}

function RatingRow({
  name,
  ratings,
}: {
  name: string
  ratings: Schemas['RatingDetails-Output']
}) {
  return (
    <TableRow name={name}>
      {ratings.course_rating.toFixed(1)}
      {ratings.slope_rating}
    </TableRow>
  )
}

export function EditCourse() {
  const navigate = useNavigate()
  const { id, loaded } = useCourse()
  const close = () => navigate(`/courses/${id}`)
  return (
    <Page title="Edit Course" onBack={close}>
      <LoadStatus loaded={loaded} failure="The Course could not be loaded." />
      {loaded.data && (
        <CourseForm
          course={loaded.data}
          save={(details) =>
            api.PUT('/courses/{course_id}', {
              params: { path: { course_id: id } },
              body: details,
            })
          }
          onSaved={close}
          onCancel={close}
        />
      )}
    </Page>
  )
}

export function AddCourse() {
  const navigate = useNavigate()
  const close = () => navigate('/courses')
  return (
    <Page title="Add an Official Course" onBack={close}>
      <CourseForm
        save={(details) => api.POST('/courses', { body: details })}
        onSaved={({ id }) => navigate(`/courses/${id}`, { replace: true })}
        onCancel={close}
      />
    </Page>
  )
}
