import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import { CLUBS, clubCount, clubSetProblem, type ClubName } from '../clubs'
import { ConfirmPage } from '../ui/ConfirmPage'
import { ClubSetField } from '../ui/forms'
import { Card, Page } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import { useSavedClubSet } from './useSavedClubSet'

/** Changes the saved Club Set. Needs signal. */
export function MyClubSet() {
  const navigate = useNavigate()
  const loaded = useSavedClubSet()
  const close = () => navigate('/')
  if (!loaded.data) {
    return (
      <Page title="My Club Set" onBack={close}>
        <LoadStatus loaded={loaded} failure="Your Club Set could not be loaded." />
      </Page>
    )
  }
  return (
    <EditClubSet
      title="My Club Set"
      explanation="Every new Round begins with these. Rounds you already started keep theirs."
      saved={loaded.data}
      onSave={async (clubs) => {
        const { response } = await api.PUT('/me/club-set', { body: clubs })
        if (response.ok) close()
        return response.ok
      }}
      onCancel={close}
    />
  )
}

/** Changes the Club Set of one Round. */
export function RoundClubSet({
  saved,
  onSave,
  onCancel,
}: {
  saved: ClubName[]
  onSave: (clubs: ClubName[]) => void
  onCancel: () => void
}) {
  return (
    <EditClubSet
      title="Clubs for this Round"
      explanation="Your saved Club Set stays the same. So do Strokes you already recorded."
      saved={saved}
      onSave={onSave}
      onCancel={onCancel}
    />
  )
}

function EditClubSet({
  title,
  explanation,
  saved,
  onSave,
  onCancel,
}: {
  title: string
  explanation: string
  saved: ClubName[]
  /** As `onConfirm` of a ConfirmPage. */
  onSave: (clubs: ClubName[]) => Promise<boolean> | void
  onCancel: () => void
}) {
  const [clubs, setClubs] = useState(saved)
  return (
    <ConfirmPage
      title={title}
      action="Save"
      disabled={Boolean(clubSetProblem(clubs))}
      onConfirm={() => onSave(clubs)}
      onCancel={onCancel}
    >
      <p>{explanation}</p>
      <Card>
        <ChooseClubs chosen={clubs} onChange={setClubs} />
      </Card>
    </ConfirmPage>
  )
}

/** Every club, to choose which ones are in a Club Set. Says what is wrong with it, if anything. */
export function ChooseClubs({
  chosen,
  onChange,
}: {
  chosen: ClubName[]
  onChange: (clubs: ClubName[]) => void
}) {
  return (
    <ClubSetField
      label={`${clubCount(chosen)} chosen`}
      clubs={CLUBS}
      chosen={chosen}
      onToggle={(toggled) =>
        onChange(
          CLUBS.map(({ name }) => name).filter(
            (name) => chosen.includes(name) !== (name === toggled),
          ),
        )
      }
      error={clubSetProblem(chosen)}
    />
  )
}
