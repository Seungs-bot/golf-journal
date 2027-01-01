import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, type Schemas } from '../api/client'
import { LoadStatus } from '../api/LoadStatus'
import { useLoaded } from '../api/useLoaded'
import { Button, ErrorAlert } from '../ui/forms'
import { Card, List, ListItem, Page } from '../ui/layout'

type User = Schemas['UserSummary']

const loadUsers = () => api.GET('/users')

const joined = (user: User) =>
  `Joined ${new Date(user.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}`

/** Who the Admins are, and a way to make someone else one. */
export function Admins() {
  const navigate = useNavigate()
  const loaded = useLoaded(loadUsers)
  const [chosen, setChosen] = useState<User>()
  const users = loaded.data ?? []
  const others = users.filter((user) => !user.is_admin)

  if (chosen) {
    return (
      <ConfirmAdmin
        user={chosen}
        onCancel={() => setChosen(undefined)}
        onDone={() => {
          setChosen(undefined)
          loaded.retry()
        }}
      />
    )
  }
  return (
    <Page title="Admins" onBack={() => navigate('/')}>
      <LoadStatus loaded={loaded} failure="The users could not be loaded." />
      {loaded.data && (
        <>
          <Card>
            {users
              .filter((user) => user.is_admin)
              .map((user) => (
                <p key={user.id}>{user.name}</p>
              ))}
          </Card>
          <p>
            {others.length > 0
              ? 'Choose someone to make them an Admin too:'
              : 'Everyone who has signed in is an Admin.'}
          </p>
          <List>
            {others.map((user) => (
              <ListItem
                key={user.id}
                title={user.name}
                detail={joined(user)}
                onClick={() => setChosen(user)}
              />
            ))}
          </List>
        </>
      )}
    </Page>
  )
}

function ConfirmAdmin({
  user,
  onCancel,
  onDone,
}: {
  user: User
  onCancel: () => void
  onDone: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  const confirm = async () => {
    setSaving(true)
    setFailed(false)
    try {
      const { response } = await api.PUT('/users/{user_id}/admin', {
        params: { path: { user_id: user.id } },
      })
      if (response.ok) return onDone()
    } catch {
      // Reported below, like any other failure.
    }
    setFailed(true)
    setSaving(false)
  }

  return (
    <Page title="Make an Admin" onBack={onCancel}>
      <Card title={user.name}>
        <p>{joined(user)}</p>
        <p>
          They will be able to add and edit every Official Course, and make
          other users Admins. This cannot be undone in the app.
        </p>
      </Card>
      {failed && (
        <ErrorAlert>That did not work. Please try again.</ErrorAlert>
      )}
      <Button look="main" disabled={saving} onClick={confirm}>
        Make them an Admin
      </Button>
      <Button onClick={onCancel}>Cancel</Button>
    </Page>
  )
}
