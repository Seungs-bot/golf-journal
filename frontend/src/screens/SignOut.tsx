import { auth } from '../auth'
import { Button } from '../ui/forms'
import { areAllSynced } from './phoneRounds'
import { usePhoneRounds } from './usePhoneRounds'

export function SignOut() {
  const { rounds } = usePhoneRounds()
  return (
    <>
      <Button onClick={() => auth.signOut({ scope: 'local' })}>Sign out</Button>
      {!areAllSynced(rounds) && (
        <p>What is not synced yet stays on this phone until you sign in again.</p>
      )}
    </>
  )
}
