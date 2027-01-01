import { Button, ErrorAlert } from '../ui/forms'
import type { Loaded } from './useLoaded'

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
        <ErrorAlert>{failure}</ErrorAlert>
        <Button look="main" onClick={loaded.retry}>
          Try again
        </Button>
      </>
    )
  }
  return loaded.data === undefined ? <p>Loading…</p> : null
}
