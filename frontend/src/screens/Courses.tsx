import { useNavigate } from 'react-router'
import { Button } from '../ui/forms'
import { Page } from '../ui/layout'
import { CourseList } from './CourseList'

export function Courses({ isAdmin }: { isAdmin: boolean }) {
  const navigate = useNavigate()
  return (
    <Page title="Courses" onBack={() => navigate('/')}>
      {isAdmin && (
        <Button look="main" onClick={() => navigate('/courses/new')}>
          Add an Official Course
        </Button>
      )}
      <CourseList onChoose={(id) => navigate(`/courses/${id}`)} />
    </Page>
  )
}
