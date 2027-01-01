import { useCallback } from 'react'
import { useParams } from 'react-router'
import { api } from '../api/client'
import { useLoaded } from '../api/useLoaded'

/** The Course whose id is in the address. */
export function useCourse() {
  const { id = '' } = useParams()
  const load = useCallback(
    () => api.GET('/courses/{course_id}', { params: { path: { course_id: id } } }),
    [id],
  )
  return { id, loaded: useLoaded(load) }
}
