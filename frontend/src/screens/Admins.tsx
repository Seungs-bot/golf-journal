import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useLoaded } from '../api/useLoaded'
import { ConfirmPage } from '../ui/ConfirmPage'
import { Card, List, ListItem, Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'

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
          loaded.reload()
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
  const confirm = async () => {
    const { response } = await api.PUT('/users/{user_id}/admin', {
      params: { path: { user_id: user.id } },
    })
    if (response.ok) onDone()
    return response.ok
  }

  return (
    <ConfirmPage
      title="Make an Admin"
      action="Make them an Admin"
      onConfirm={confirm}
      onCancel={onCancel}
    >
      <Card title={user.name}>
        <p>{joined(user)}</p>
        <p>
          They will be able to add and edit every Official Course, and make
          other users Admins. This cannot be undone in the app.
        </p>
      </Card>
    </ConfirmPage>
  )
}
