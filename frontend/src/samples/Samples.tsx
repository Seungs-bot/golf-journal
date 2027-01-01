import { useEffect, useState } from 'react'
import {
  ClubKeys,
  EntryScreen,
  ExactPuttsKeys,
  FirstPuttDistanceKeys,
  PuttsKeys,
  StrokeCountKeys,
  StrokeResultKeys,
  type Club,
  type FirstPuttDistance,
} from '../ui/entry'
import { Button, ErrorAlert, Field, SelectField } from '../ui/forms'
import { Card, List, ListItem, Page, Table, TableRow, WelcomeScreen } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import fairway from '../ui/photos/fairway.webp'
import hazard from '../ui/photos/hazard.webp'

/** Sample screens showing the shared components. Development only, and they record nothing. */
const SCREENS = {
  '#stroke': StrokeSample,
  '#putting': PuttingSample,
  '#count': CountSample,
  '#list': ListSample,
  '#form': FormSample,
  '#details': DetailsSample,
  '#loading': LoadingSample,
  '#welcome': WelcomeSample,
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
        <ListItem title="Stroke count entry" onClick={open('#count')} />
        <ListItem title="List" onClick={open('#list')} />
        <ListItem title="Form" onClick={open('#form')} />
        <ListItem title="Details" onClick={open('#details')} />
        <ListItem title="Loading" onClick={open('#loading')} />
        <ListItem title="Welcome" onClick={open('#welcome')} />
      </List>
    </Page>
  )
}

const CLUBS: Club[] = [
  { name: 'Driver', type: 'driver' },
  { name: '3W', type: 'wood' },
  { name: '5W', type: 'wood' },
  { name: '4H', type: 'hybrid' },
  { name: '5i', type: 'iron' },
  { name: '6i', type: 'iron' },
  { name: '7i', type: 'iron' },
  { name: '8i', type: 'iron' },
  { name: '9i', type: 'iron' },
  { name: 'PW', type: 'wedge' },
  { name: 'GW', type: 'wedge' },
  { name: 'SW', type: 'wedge' },
  { name: 'LW', type: 'wedge' },
  { name: 'Putter', type: 'putter' },
]

const nothing = () => {}

const footer = (
  <>
    <Button look="quiet">Undo</Button>
    <Button look="quiet">+1 penalty</Button>
  </>
)

function StrokeSample() {
  const [club, setClub] = useState<string>()
  return (
    <EntryScreen
      title="Hole 4, par 4"
      detail="Ball on: Rough"
      onDetail={nothing}
      strokes={4}
      trail="Driver › Rough · 5i › Rough · 7i › OB / lost +1"
      trailAction={<Button>Forward drop: +2</Button>}
      footer={footer}
    >
      <ClubKeys clubs={CLUBS} selected={club} onSelect={setClub} />
      <StrokeResultKeys
        disabled={!club}
        onSelect={() => setClub(undefined)}
      />
    </EntryScreen>
  )
}

function PuttingSample() {
  const [distance, setDistance] = useState<FirstPuttDistance>()
  const [exact, setExact] = useState(false)
  const clear = () => {
    setDistance(undefined)
    setExact(false)
  }
  return (
    <EntryScreen
      title="Hole 4, par 4"
      detail="Ball on: Green"
      onDetail={nothing}
      strokes={2}
      trail="Driver › Fairway · 7i › Green"
      footer={footer}
    >
      {exact ? (
        <ExactPuttsKeys onSelect={clear} />
      ) : (
        <>
          <FirstPuttDistanceKeys selected={distance} onSelect={setDistance} />
          <PuttsKeys
            disabled={!distance}
            onSelect={(putts) => (putts === '4+' ? setExact(true) : clear())}
          />
        </>
      )}
    </EntryScreen>
  )
}

function CountSample() {
  const [strokes, setStrokes] = useState<number>()
  return (
    <EntryScreen
      title="Hole 14, par 4"
      detail="Scorecard: 68 (+15)"
      onDetail={nothing}
      strokes={strokes}
      footer={
        <>
          <Button look="quiet">‹ Hole 13</Button>
          <Button look="quiet">Hole 15 ›</Button>
        </>
      }
    >
      <ErrorAlert>
        Hole 14 is not saved. Check your signal, then record it again.
      </ErrorAlert>
      <StrokeCountKeys
        selected={strokes}
        disabled={false}
        onSelect={setStrokes}
      />
    </EntryScreen>
  )
}

function ListSample() {
  return (
    <Page title="Courses" onBack={open('')}>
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
    <Page title="Add a Course" onBack={open('#list')}>
      <ErrorAlert>The Course could not be saved. Please try again.</ErrorAlert>
      <Card>
        <Field label="Name" defaultValue="Example Park" />
        <SelectField label="Holes" defaultValue="18">
          <option>9</option>
          <option>18</option>
        </SelectField>
      </Card>
      <Card title="Holes">
        <Table columns={['Hole', 'Par', 'Stroke index']}>
          {[1, 2, 3].map((hole) => (
            <TableRow key={hole} name={String(hole)}>
              <Field
                label={`Par, hole ${hole}`}
                labelHidden
                defaultValue="4"
                inputMode="numeric"
              />
              <Field
                label={`Stroke index, hole ${hole}`}
                labelHidden
                defaultValue={Math.min(hole, 2)}
                inputMode="numeric"
                error={hole === 3 ? '2 is already used on hole 2.' : undefined}
              />
            </TableRow>
          ))}
        </Table>
      </Card>
      <Button look="main">Save</Button>
      <Button onClick={open('#list')}>Cancel</Button>
      <Button disabled>Not available yet</Button>
    </Page>
  )
}

function DetailsSample() {
  return (
    <Page title="Example Park" onBack={open('#list')}>
      <p>Official, 18 holes, par 72</p>
      <Card title="Tees">
        <Table columns={['Tee', 'Course Rating', 'Slope Rating']}>
          <TableRow name="Blue">
            {'72.4'}
            {131}
          </TableRow>
          <TableRow name="A Tee with a long name">
            {'75.6'}
            {137}
          </TableRow>
        </Table>
      </Card>
      <Card title="9 strokes, level with par after 2 holes">
        <Table columns={['Hole', 'Par', 'Strokes']}>
          <TableRow name="1">
            {4}
            <Button>5</Button>
          </TableRow>
          <TableRow name="2">
            {5}
            <Button>4</Button>
          </TableRow>
        </Table>
      </Card>
    </Page>
  )
}

function LoadingSample() {
  const [failed, setFailed] = useState(true)
  return (
    <Page title="Courses" onBack={open('')}>
      <LoadStatus
        loaded={{ failed, reload: () => setFailed(false) }}
        failure="The Courses could not be loaded."
      />
    </Page>
  )
}

function WelcomeSample() {
  return (
    <WelcomeScreen>
      <h1>Golf Journal</h1>
      <Button look="main">Get started</Button>
    </WelcomeScreen>
  )
}
