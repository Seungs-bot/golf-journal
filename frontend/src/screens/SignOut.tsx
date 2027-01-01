import { auth } from '../auth'
import { Button } from '../ui/forms'

export function SignOut() {
  return (
    <Button onClick={() => auth.signOut({ scope: 'local' })}>Sign out</Button>
  )
}
