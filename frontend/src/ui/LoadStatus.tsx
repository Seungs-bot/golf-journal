import { Button, ErrorAlert } from './forms'
import type { Loaded } from '../api/useLoaded'

/** What to show until `loaded` has its data: that it is loading, or a way to try again. */
export function LoadStatus({
  loaded,
  failure,
}: {
  loaded: Loaded<unknown>
  /** Such as "The Courses could not be loaded." */
  failure: string
}) {
  if (loaded.failed) {
    return (
      <>
        <ErrorAlert>{`${failure} Check your signal.`}</ErrorAlert>
        <Button look="main" onClick={loaded.reload}>
          Try again
        </Button>
      </>
    )
  }
  return loaded.data === undefined ? <p>Loading…</p> : null
}
