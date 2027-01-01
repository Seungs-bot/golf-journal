import { useState, type ReactNode } from 'react'
import { clubsFor, type ClubName } from '../clubs'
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
import { Button } from '../ui/forms'
import { Card } from '../ui/layout'
import {
  STARTING_POSITIONS,
  type FirstPuttDistance,
  type StartingPosition,
  type StrokeResult,
} from '../ui/places'
import {
  addPenalty,
  addStroke,
  ballOn,
  changeClub,
  changeResult,
  changeStart,
  extraPenalty,
  isComplete,
  removeStroke,
  type HoleRecord,
  type Stroke,
} from './holeRecord'
import { holeCount, shortScore } from './score'
import type { Hole } from './useRound'

/** What the keys on the screen are for. An `index` is a Stroke's place on the hole, from 0. */
type Panel =
  | { kind: 'next' }
  | { kind: 'count' }
  | { kind: 'correct stroke'; index: number }
  | { kind: 'correct putting' }
  | {
      /** Where a Stroke starts, which can be the one still to come. */
      kind: 'start'
      index: number
      /** It is part of a correction, so undoing takes that back too. */
      completesCorrection?: boolean
    }
const NEXT: Panel = { kind: 'next' }

/** What every panel needs to draw the screen. */
interface ScreenProps {
  title: string
  strokes?: number
  onBack: () => void
}

/** Records one hole: each Stroke, then the putts, or only how many strokes there were. */
export function RecordHole({
  holes,
  index,
  clubSet,
  next,
  justCompleted,
  alert,
  onRecord,
  onUndo,
  onComplete,
  onOpenHole,
  onOpenScorecard,
}: {
  holes: Hole[]
  index: number
  /** The clubs the Player has in this Round. */
  clubSet: ClubName[]
  /** The hole to record after this one. */
  next?: Hole
  /** The hole that was completed just before this one opened. */
  justCompleted?: Hole
  /** An ErrorAlert about a hole that is not as it was recorded. */
  alert?: ReactNode
  onRecord: (number: number, record: HoleRecord) => void
  onUndo: (number: number) => void
  /** Moves on to the next hole. */
  onComplete: () => void
  onOpenHole: (number: number) => void
  onOpenScorecard: () => void
}) {
  const hole = holes[index]
  const { number, record } = hole
  const { strokes, putting, countOnly } = record
  const [panel, setPanel] = useState<Panel>(
    countOnly === undefined ? NEXT : { kind: 'count' },
  )
  const [club, setClub] = useState<Stroke['club']>()
  const [distance, setDistance] = useState<FirstPuttDistance>()
  const [exactPutts, setExactPutts] = useState(false)
  /** Where the Recorder says the ball is, if they had to. */
  const [place, setPlace] = useState<StartingPosition>()

  const ball = place ?? ballOn(strokes)
  const isPlayed = isComplete(record) && countOnly === undefined
  const isHalfMade =
    panel.kind !== 'next' || Boolean(club || distance || exactPutts)
  const open = (panel: Panel) => {
    setPanel(panel)
    setClub(undefined)
    setDistance(undefined)
    setExactPutts(false)
  }
  const clear = () => open(NEXT)

  /** Saves a change to the Strokes or putts. The next hole opens if that completes this one. */
  const save = (changed: HoleRecord) => {
    clear()
    setPlace(undefined)
    onRecord(number, changed)
    if (isComplete(changed) && !isPlayed) onComplete()
  }

  const screen: ScreenProps = {
    title: `Hole ${number}, par ${hole.par}`,
    strokes: hole.strokeCount,
    onBack: onOpenScorecard,
  }

  if (panel.kind === 'count') {
    return (
      <CountHole
        screen={screen}
        alert={alert}
        holes={holes}
        index={index}
        onCount={(count) => {
          onRecord(number, { countOnly: count, strokes: [] })
          onComplete()
        }}
        onRecordStrokes={clear}
        onOpenHole={onOpenHole}
      />
    )
  }

  const trail = (
    <>
      {strokes.map((stroke, i) => {
        const selected = panel.kind === 'correct stroke' && panel.index === i
        return (
          <StrokeEntry
            key={i}
            club={stroke.club}
            result={stroke.result}
            penalties={stroke.penalty_strokes}
            selected={selected}
            onClick={() =>
              open(selected ? NEXT : { kind: 'correct stroke', index: i })
            }
          />
        )
      })}
      {putting && (
        <PuttingEntry
          distance={putting.first_putt_distance}
          putts={putting.putts}
          selected={panel.kind === 'correct putting'}
          onClick={() =>
            open(
              panel.kind === 'correct putting'
                ? NEXT
                : { kind: 'correct putting' },
            )
          }
        />
      )}
    </>
  )

  // Another phone's version can arrive meanwhile and not have that Stroke.
  if (panel.kind === 'correct stroke' && strokes[panel.index]) {
    return (
      <CorrectStroke
        key={panel.index}
        screen={screen}
        alert={alert}
        trail={trail}
        record={record}
        index={panel.index}
        par={hole.par}
        clubSet={clubSet}
        onAdjust={(changed) => onRecord(number, changed)}
        onSave={save}
        onSaveAndAskDrop={(changed) => {
          save(changed)
          open({
            kind: 'start',
            index: panel.index + 1,
            completesCorrection: true,
          })
        }}
        onChooseStart={() => open({ kind: 'start', index: panel.index })}
        onDone={clear}
      />
    )
  }

  const undo = () => {
    if (panel.kind === 'start' && panel.completesCorrection) {
      clear()
      return onUndo(number)
    }
    if (isHalfMade) return clear()
    if (place) return setPlace(undefined)
    if (hole.canUndo) return onUndo(number)
    if (justCompleted) {
      onUndo(justCompleted.number)
      onOpenHole(justCompleted.number)
    }
  }

  const keys = () => {
    if (panel.kind === 'start' || (ball === undefined && !isPlayed)) {
      const startIndex = panel.kind === 'start' ? panel.index : strokes.length
      const previous: Stroke | undefined = strokes[startIndex - 1]
      return (
        <StartingPositionKeys
          title={
            previous?.result === 'hazard'
              ? 'Hazard, +1. Where was the ball dropped?'
              : startIndex === strokes.length
                ? 'Where is the ball now?'
                : `Where was Stroke ${startIndex + 1} played from?`
          }
          hasTee={previous?.starting_position === 'tee'}
          onSelect={(position) => {
            if (startIndex < strokes.length) {
              return save(changeStart(record, startIndex, position))
            }
            setPlace(position)
            setPanel(NEXT)
          }}
        />
      )
    }
    if (panel.kind === 'correct putting' || (ball === 'green' && !isPlayed)) {
      const chosen = distance ?? putting?.first_putt_distance
      const savePutts = (putts: number) => {
        if (!chosen) return
        save({ strokes, putting: { first_putt_distance: chosen, putts } })
      }
      if (exactPutts) return <ExactPuttsKeys onSelect={savePutts} />
      return (
        <>
          <FirstPuttDistanceKeys selected={chosen} onSelect={setDistance} />
          <PuttsKeys
            disabled={!chosen}
            onSelect={(putts) =>
              putts === '4+' ? setExactPutts(true) : savePutts(putts)
            }
          />
        </>
      )
    }
    if (isPlayed) {
      return (
        <Card title={`Hole ${number} is complete`}>
          <p>To correct an entry, tap it above.</p>
          <Button
            look="main"
            onClick={() => (next ? onOpenHole(next.number) : onOpenScorecard())}
          >
            {next ? `Record hole ${next.number}` : 'See the Scorecard'}
          </Button>
        </Card>
      )
    }
    // Never so here, as each has its own keys above.
    if (!ball || ball === 'green') return null
    return (
      <>
        <ClubKeys
          clubs={clubsFor(clubSet, ball, hole.par)}
          selected={club}
          onSelect={setClub}
        />
        <StrokeResultKeys
          disabled={!club}
          onSelect={(result) => {
            if (!club) return
            save(addStroke(record, { club, starting_position: ball, result }))
          }}
        />
      </>
    )
  }

  /** The button under the title, and what it does if it can be tapped. */
  const detail = (): [string, (() => void)?] => {
    if (isPlayed) return ['Ball in the hole']
    if (ball === undefined || panel.kind === 'start') return ['Ball on: ?']
    if (ball === 'green') return ['Ball on: Green']
    return [
      `Ball on: ${STARTING_POSITIONS[ball].name}`,
      strokes.length > 0
        ? () => open({ kind: 'start', index: strokes.length })
        : undefined,
    ]
  }

  /** What the trail says while there are no Strokes. */
  const note = () => {
    if (countOnly !== undefined) return 'Only the number of strokes is recorded.'
    const total = shortScore(holes)
    const unsynced = holes.filter((hole) => !hole.isSynced).length
    return [
      justCompleted && `Hole ${justCompleted.number}: ${justCompleted.strokeCount}.`,
      total ? `Total${total}.` : 'No Strokes yet.',
      unsynced > 0 && `${holeCount(unsynced)} not synced yet.`,
    ]
      .filter(Boolean)
      .join(' ')
  }

  const undoesHere = isHalfMade || Boolean(place) || hole.canUndo
  // Until this hole has a Stroke, a penalty belongs to the one just completed.
  const penalised = strokes.length > 0 || !justCompleted ? hole : justCompleted
  const lastPenalised = penalised.record.strokes.length - 1
  const [detailText, onDetail] = detail()
  return (
    <EntryScreen
      {...screen}
      detail={detailText}
      onDetail={onDetail}
      trail={strokes.length > 0 ? trail : note()}
      trailAction={
        panel.kind === 'next' && (
          <DropButton record={record} index={strokes.length - 1} onSave={save} />
        )
      }
      footer={
        <>
          <Button
            look="quiet"
            disabled={!undoesHere && !justCompleted?.canUndo}
            onClick={undo}
          >
            {undoesHere || !justCompleted
              ? 'Undo'
              : `Undo, hole ${justCompleted.number}`}
          </Button>
          <Button
            look="quiet"
            disabled={lastPenalised < 0}
            onClick={() =>
              onRecord(
                penalised.number,
                addPenalty(penalised.record, lastPenalised, 1),
              )
            }
          >
            {penalised === hole
              ? '+1 penalty'
              : `+1 penalty, hole ${penalised.number}`}
          </Button>
          <Button look="quiet" onClick={() => open({ kind: 'count' })}>
            Count only
          </Button>
        </>
      }
    >
      {alert}
      {keys()}
    </EntryScreen>
  )
}

/** Records only how many strokes a hole took. */
function CountHole({
  screen,
  alert,
  holes,
  index,
  onCount,
  onRecordStrokes,
  onOpenHole,
}: {
  screen: ScreenProps
  alert?: ReactNode
  holes: Hole[]
  index: number
  onCount: (strokes: number) => void
  onRecordStrokes: () => void
  onOpenHole: (number: number) => void
}) {
  const { countOnly, strokes } = holes[index].record
  const previous = holes[index - 1]
  const following = holes[index + 1]
  return (
    <EntryScreen
      {...screen}
      detail={`Scorecard${shortScore(holes)}`}
      onDetail={screen.onBack}
      trail={
        strokes.length > 0 ? 'This will replace the Strokes here.' : undefined
      }
      footer={
        <>
          <Button
            look="quiet"
            disabled={!previous}
            onClick={() => onOpenHole(previous.number)}
          >
            {previous ? `‹ Hole ${previous.number}` : 'First hole'}
          </Button>
          <Button look="quiet" onClick={onRecordStrokes}>
            Record Strokes
          </Button>
          <Button
            look="quiet"
            disabled={!following}
            onClick={() => onOpenHole(following.number)}
          >
            {following ? `Hole ${following.number} ›` : 'Last hole'}
          </Button>
        </>
      }
    >
      {alert}
      <StrokeCountKeys selected={countOnly} onSelect={onCount} />
    </EntryScreen>
  )
}

/** Corrects one Stroke that is already recorded. */
function CorrectStroke({
  screen,
  alert,
  trail,
  record,
  index,
  par,
  clubSet,
  onAdjust,
  onSave,
  onSaveAndAskDrop,
  onChooseStart,
  onDone,
}: {
  screen: ScreenProps
  alert?: ReactNode
  trail: ReactNode
  record: HoleRecord
  index: number
  par: number
  clubSet: ClubName[]
  /** Saves a change and stays here. */
  onAdjust: (changed: HoleRecord) => void
  /** Saves a change and closes the correction. */
  onSave: (changed: HoleRecord) => void
  /** Saves a change to a hazard, which leaves open where the next Stroke started. */
  onSaveAndAskDrop: (changed: HoleRecord) => void
  onChooseStart: () => void
  onDone: () => void
}) {
  const stroke = record.strokes[index]
  // It may have been removed from the Club Set since. Still offered after a wrong tap here.
  const [clubBefore] = useState(stroke.club)
  const hasNext = index < record.strokes.length - 1
  const correctResult = (result: StrokeResult) => {
    if (result === stroke.result) return onDone()
    const changed = changeResult(record, index, result)
    if (result === 'hazard' && hasNext) onSaveAndAskDrop(changed)
    else onSave(changed)
  }
  return (
    <EntryScreen
      {...screen}
      detail={`From: ${STARTING_POSITIONS[stroke.starting_position].name}`}
      // The first Stroke is always from the tee.
      onDetail={index > 0 ? onChooseStart : undefined}
      trail={trail}
      trailAction={
        extraPenalty(stroke) > 0 ? (
          <Button onClick={() => onAdjust(addPenalty(record, index, -1))}>
            −1 penalty
          </Button>
        ) : (
          <DropButton record={record} index={index} onSave={onSave} />
        )
      }
      footer={
        <>
          <Button look="quiet" onClick={onDone}>
            Done
          </Button>
          <Button
            look="quiet"
            onClick={() => onAdjust(addPenalty(record, index, 1))}
          >
            +1 penalty
          </Button>
          <Button
            look="quiet"
            onClick={() => onSave(removeStroke(record, index))}
          >
            Remove Stroke
          </Button>
        </>
      }
    >
      {alert}
      <ClubKeys
        clubs={clubsFor([...clubSet, clubBefore], stroke.starting_position, par)}
        selected={stroke.club}
        onSelect={(club) => onAdjust(changeClub(record, index, club))}
      />
      <StrokeResultKeys
        selected={stroke.result}
        hasNext={hasNext}
        onSelect={correctResult}
      />
    </EntryScreen>
  )
}

/** After OB, switches between replaying and the forward drop. Otherwise nothing. */
function DropButton({
  record,
  index,
  onSave,
}: {
  record: HoleRecord
  index: number
  onSave: (changed: HoleRecord) => void
}) {
  const stroke: Stroke | undefined = record.strokes[index]
  if (stroke?.result !== 'ob') return null
  return (
    <Button
      onClick={() =>
        onSave(changeResult(record, index, 'ob', !stroke.forward_drop))
      }
    >
      {stroke.forward_drop ? 'Replay: +1' : 'Forward drop: +2'}
    </Button>
  )
}
