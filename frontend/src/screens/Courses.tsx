import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import { LoadStatus } from '../api/LoadStatus'
import { useLoaded } from '../api/useLoaded'
import { Button, Field } from '../ui/forms'
import { Card, List, ListItem, Page } from '../ui/layout'

const loadCourses = () => api.GET('/courses')

export function Courses({ isAdmin }: { isAdmin: boolean }) {
  const navigate = useNavigate()
  const loaded = useLoaded(loadCourses)
  const [search, setSearch] = useState('')
  const courses = loaded.data ?? []
  const found = courses.filter(({ name }) =>
    name.toLowerCase().includes(search.trim().toLowerCase()),
  )
  return (
    <Page title="Courses" onBack={() => navigate('/')}>
      <LoadStatus loaded={loaded} failure="The Courses could not be loaded." />
      {loaded.data && isAdmin && (
        <Button look="main" onClick={() => navigate('/courses/new')}>
          Add an Official Course
        </Button>
      )}
      {courses.length > 0 && (
        <Card>
          <Field
            label="Find a Course"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </Card>
      )}
      <List>
        {found.map(({ id, name, hole_count }) => (
          <ListItem
            key={id}
            title={name}
            detail={`Official, ${hole_count} holes`}
            onClick={() => navigate(`/courses/${id}`)}
          />
        ))}
      </List>
      {loaded.data && found.length === 0 && (
        <p>
          {courses.length === 0
            ? 'No Courses have been added yet.'
            : 'No Course has that name.'}
        </p>
      )}
    </Page>
  )
}
