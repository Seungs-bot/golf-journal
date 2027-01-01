import { useEffect, useState } from 'react'
import { clubsFor, STANDARD_CLUB_SET } from '../clubs'
import { ChooseClubs } from '../screens/ClubSet'
import {
  ClubKeys,
  EntryScreen,
  ExactPuttsKeys,
  FirstPuttDistanceKeys,
  PuttingEntry,
  PuttsKeys,
  StartingPositionKeys,
  StrokeCountKeys,
  StrokeEntry,
  StrokeResultKeys,
} from '../ui/entry'
import { ConfirmPage } from '../ui/ConfirmPage'
import { Button, ErrorAlert, Field, SelectField } from '../ui/forms'
import { Card, List, ListItem, Page, Table, TableRow, WelcomeScreen } from '../ui/layout'
import { LoadStatus } from '../ui/LoadStatus'
import fairway from '../ui/photos/fairway.webp'
import hazard from '../ui/photos/hazard.webp'
import type { FirstPuttDistance } from '../ui/places'

/** Sample screens showing the shared components. Development only, and they record nothing. */
const SCREENS = {
  '#stroke': StrokeSample,
  '#start': StartSample,
  '#putting': PuttingSample,
  '#count': CountSample,
  '#list': ListSample,
  '#form': FormSample,
  '#clubs': ClubSetSample,
  '#details': DetailsSample,
  '#confirm': ConfirmSample,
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
        <ListItem title="Starting position" onClick={open('#start')} />
        <ListItem title="Putting entry" onClick={open('#putting')} />
        <ListItem title="Stroke count entry" onClick={open('#count')} />
        <ListItem title="List" onClick={open('#list')} />
        <ListItem title="Form" onClick={open('#form')} />
        <ListItem title="Club Set" onClick={open('#clubs')} />
        <ListItem title="Details" onClick={open('#details')} />
        <ListItem title="Confirm" onClick={open('#confirm')} />
        <ListItem title="Loading" onClick={open('#loading')} />
        <ListItem title="Welcome" onClick={open('#welcome')} />
      </List>
    </Page>
  )
}

const nothing = () => {}

const footer = (
  <>
    <Button look="quiet">Undo</Button>
    <Button look="quiet">+1 penalty, hole 13</Button>
    <Button look="quiet">Count only</Button>
  </>
)

function StrokeSample() {
  const [club, setClub] = useState<string>()
  const [corrected, setCorrected] = useState(false)
  return (
    <EntryScreen
      title="Hole 14, par 4"
      detail="Ball on: Edge of green"
      onDetail={open('#start')}
      onBack={open('')}
      strokes={4}
      trail={
        <>
          <StrokeEntry
            club="Driver"
            result="rough"
            penalties={0}
            selected={corrected}
            onClick={() => setCorrected(!corrected)}
          />
          <StrokeEntry
            club="5i"
            result="ob"
            penalties={1}
            selected={false}
            onClick={nothing}
          />
        </>
      }
      trailAction={<Button>Forward drop: +2</Button>}
      footer={footer}
    >
      <ErrorAlert
        action={
          <>
            <Button>Use mine</Button>
            <Button>OK</Button>
          </>
        }
      >
        Hole 13 changed elsewhere: 5 strokes. Yours: 4.
      </ErrorAlert>
      <ClubKeys
        clubs={clubsFor(STANDARD_CLUB_SET, 'edge', 4)}
        selected={corrected ? 'Driver' : club}
        onSelect={setClub}
      />
      <StrokeResultKeys
        selected={corrected ? 'rough' : undefined}
        disabled={!club && !corrected}
        hasNext={corrected}
        onSelect={() => setClub(undefined)}
      />
    </EntryScreen>
  )
}

function StartSample() {
  return (
    <EntryScreen
      title="Hole 4, par 4"
      detail="Ball on: ?"
      onBack={open('')}
      strokes={2}
      trail={
        <StrokeEntry
          club="Driver"
          result="hazard"
          penalties={1}
          selected={false}
          onClick={nothing}
        />
      }
      footer={footer}
    >
      <StartingPositionKeys
        title="Hazard, +1. Where was the ball dropped?"
        hasTee
        onSelect={nothing}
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
      onBack={open('')}
      strokes={4}
      trail={
        <>
          <StrokeEntry
            club="7i"
            result="green"
            penalties={0}
            selected={false}
            onClick={nothing}
          />
          <PuttingEntry
            distance="long"
            putts={3}
            selected={false}
            onClick={nothing}
          />
        </>
      }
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
      onBack={open('')}
      strokes={strokes}
      footer={
        <>
          <Button look="quiet">‹ Hole 13</Button>
          <Button look="quiet">Record Strokes</Button>
          <Button look="quiet">Hole 15 ›</Button>
        </>
      }
    >
      <StrokeCountKeys selected={strokes} onSelect={setStrokes} />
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

function ClubSetSample() {
  const [clubs, setClubs] = useState(STANDARD_CLUB_SET)
  return (
    <Page title="My Club Set" onBack={open('')}>
      <Card>
        <ChooseClubs chosen={clubs} onChange={setClubs} />
      </Card>
      <Button look="main">Save</Button>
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

function ConfirmSample() {
  return (
    <ConfirmPage
      title="Delete Scorecard"
      action="Delete for good"
      onConfirm={() => Promise.resolve(false)}
      onCancel={open('')}
    >
      <Card title="Example Park">
        <p>This cannot be undone.</p>
      </Card>
    </ConfirmPage>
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
