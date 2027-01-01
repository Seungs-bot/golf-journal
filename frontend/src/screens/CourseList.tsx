import { useState } from 'react'
import { api } from '../api/client'
import { useLoaded } from '../api/useLoaded'
import { Field } from '../ui/forms'
import { Card, List, ListItem } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'

const loadCourses = () => api.GET('/courses')

/** Every Course the user can see, with a way to find one by name. */
export function CourseList({ onChoose }: { onChoose: (id: string) => void }) {
  const loaded = useLoaded(loadCourses)
  const [search, setSearch] = useState('')
  const courses = loaded.data ?? []
  const found = courses.filter(({ name }) =>
    name.toLowerCase().includes(search.trim().toLowerCase()),
  )
  return (
    <>
      <LoadStatus loaded={loaded} failure="The Courses could not be loaded. Check your signal." />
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
            onClick={() => onChoose(id)}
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
    </>
  )
}
