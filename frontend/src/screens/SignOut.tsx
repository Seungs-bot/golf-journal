import { auth } from '../auth'
import { Button } from '../ui/forms'
import { isRoundSynced } from './phoneRounds'
import { usePhoneRounds } from './usePhoneRounds'

export function SignOut() {
  const { rounds = {} } = usePhoneRounds()
  return (
    <>
      <Button onClick={() => auth.signOut({ scope: 'local' })}>Sign out</Button>
      {!Object.values(rounds).every(isRoundSynced) && (
        <p>What is not synced yet stays on this phone until you sign in again.</p>
      )}
    </>
  )
}
