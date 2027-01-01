import { useEffect, useState } from 'react'
import {
  ClubKey,
  EntryScreen,
  FirstPuttDistanceKey,
  KeyGroup,
  PuttsKey,
  StrokeResultKey,
  type FirstPuttDistance,
} from '../ui/entry'
import type { ClubType } from '../ui/ClubPicture'
import { Button, ErrorAlert, Field } from '../ui/forms'
import { Card, List, ListItem, Page } from '../ui/layout'
import fairway from '../ui/photos/fairway.webp'
import hazard from '../ui/photos/hazard.webp'

/** Sample screens showing the shared components. Development only, and they record nothing. */
const SCREENS = {
  '#stroke': StrokeSample,
  '#putting': PuttingSample,
  '#list': ListSample,
  '#form': FormSample,
}

export default function Samples() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const Screen = SCREENS[hash as keyof typeof SCREENS] ?? Index
  return <Screen />
}

const open = (hash: string) => () => {
  window.location.hash = hash
}

function Index() {
  return (
    <Page title="Sample screens">
      <List>
        <ListItem title="Stroke entry" onClick={open('#stroke')} />
        <ListItem title="Putting entry" onClick={open('#putting')} />
        <ListItem title="List" onClick={open('#list')} />
        <ListItem title="Form" onClick={open('#form')} />
      </List>
    </Page>
  )
}

const CLUBS: [name: string, type: ClubType][] = [
  ['Driver', 'driver'],
  ['3W', 'wood'],
  ['5W', 'wood'],
  ['4H', 'hybrid'],
  ['5i', 'iron'],
  ['6i', 'iron'],
  ['7i', 'iron'],
  ['8i', 'iron'],
  ['9i', 'iron'],
  ['PW', 'wedge'],
  ['GW', 'wedge'],
  ['SW', 'wedge'],
  ['LW', 'wedge'],
  ['Putter', 'putter'],
]

const footer = (
  <>
    <Button look="quiet">Undo</Button>
    <Button look="quiet">+1 penalty</Button>
  </>
)

function StrokeSample() {
  const [club, setClub] = useState<string>()
  const clear = () => setClub(undefined)
  return (
    <EntryScreen
      title="Hole 4, par 4"
      ballOn="Fairway"
      strokes={1}
      trail="Driver › Fairway"
      footer={footer}
    >
      <KeyGroup title="Club" columns={5} height={3}>
        {CLUBS.map(([name, type]) => (
          <ClubKey
            key={name}
            name={name}
            type={type}
            selected={club === name}
            onClick={() => setClub(name)}
          />
        ))}
      </KeyGroup>
      <KeyGroup title="Where did it finish?" columns={4} height={2.7}>
        {(
          [
            'fairway',
            'rough',
            'bunker',
            'edge',
            'green',
            'hazard',
            'ob',
            'holed',
          ] as const
        ).map((result) => (
          <StrokeResultKey
            key={result}
            result={result}
            disabled={!club}
            onClick={clear}
          />
        ))}
      </KeyGroup>
    </EntryScreen>
  )
}

function PuttingSample() {
  const [distance, setDistance] = useState<FirstPuttDistance>()
  return (
    <EntryScreen
      title="Hole 4, par 4"
      ballOn="Green"
      strokes={2}
      trail="Driver › Fairway · 7i › Green"
      footer={footer}
    >
      <KeyGroup title="First Putt Distance" columns={3} height={1.2}>
        {(['short', 'medium', 'long'] as const).map((each) => (
          <FirstPuttDistanceKey
            key={each}
            distance={each}
            selected={distance === each}
            onClick={() => setDistance(each)}
          />
        ))}
      </KeyGroup>
      <KeyGroup title="Putts" columns={4} height={1}>
        {([1, 2, 3, '4+'] as const).map((putts) => (
          <PuttsKey
            key={putts}
            putts={putts}
            disabled={!distance}
            onClick={() => setDistance(undefined)}
          />
        ))}
      </KeyGroup>
    </EntryScreen>
  )
}

function ListSample() {
  return (
    <Page title="Courses">
      <List>
        <ListItem
          title="Example Park"
          detail="Official, 18 holes"
          photo={fairway}
          onClick={open('#form')}
        />
        <ListItem
          title="Sample Lakes"
          detail="Official, 18 holes"
          photo={hazard}
          onClick={open('#form')}
        />
        <ListItem
          title="A Course with a name too long for one line"
          detail="Personal, 9 holes"
          onClick={open('#form')}
        />
      </List>
      <Button look="main" onClick={open('#form')}>
        Add a Course
      </Button>
    </Page>
  )
}

function FormSample() {
  return (
    <Page title="Add a Course">
      <ErrorAlert>The Course could not be saved. Please try again.</ErrorAlert>
      <Card>
        <Field label="Name" defaultValue="Example Park" />
        <Field
          label="Stroke index, hole 7"
          defaultValue="3"
          inputMode="numeric"
          error="3 is already used on hole 2."
        />
      </Card>
      <Button look="main">Save</Button>
      <Button onClick={open('#list')}>Cancel</Button>
      <Button disabled>Not available yet</Button>
    </Page>
  )
}
