import { useState, type ReactNode } from 'react'
import { CLUBS } from '../clubs'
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
import { Button, ErrorAlert } from '../ui/forms'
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
import { shortScore } from './score'
import type { Hole } from './useRound'

/** What the keys on the screen are for. An `index` is a Stroke's place on the hole, from 0. */
type Panel =
  | { kind: 'next' }
  | { kind: 'count' }
  | { kind: 'correct stroke'; index: number }
  | { kind: 'correct putting' }
  /** Where a Stroke starts, which can be the one still to come. */
  | { kind: 'start'; index: number }
const NEXT: Panel = { kind: 'next' }

/** Records one hole: each Stroke, then the putts, or only how many strokes there were. */
export function RecordHole({
  holes,
  index,
  finished,
  saveAgain,
  onRecord,
  onUndo,
  onComplete,
  onOpenHole,
  onOpenScorecard,
}: {
  holes: Hole[]
  index: number
  /** The hole that was completed just before this one opened. */
  finished?: Hole
  /** A Button, if there are holes that could not be saved. */
  saveAgain?: ReactNode
  onRecord: (number: number, record: HoleRecord) => void
  onUndo: (number: number) => void
  /** Moves on to the next hole. */
  onComplete: () => void
  onOpenHole: (number: number) => void
  onOpenScorecard: () => void
}) {
  const hole = holes[index]
  const { number, par, record } = hole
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
  const clear = () => {
    setPanel(NEXT)
    setClub(undefined)
    setDistance(undefined)
    setExactPutts(false)
  }

  /** Saves a change to the Strokes or putts. The next hole opens if that completes this one. */
  const save = (changed: HoleRecord) => {
    clear()
    setPlace(undefined)
    onRecord(number, changed)
    if (isComplete(changed) && !isPlayed) onComplete()
  }

  const undo = () => {
    if (isHalfMade) return clear()
    if (place) return setPlace(undefined)
    if (hole.canUndo) return onUndo(number)
    if (finished) {
      onUndo(finished.number)
      onOpenHole(finished.number)
    }
  }

  const correctedIndex = panel.kind === 'correct stroke' ? panel.index : -1
  const corrected: Stroke | undefined = strokes[correctedIndex]

  const correctResult = (result: StrokeResult) => {
    if (result === corrected.result) return clear()
    save(changeResult(record, correctedIndex, result))
    if (result === 'hazard' && correctedIndex < strokes.length - 1) {
      setPanel({ kind: 'start', index: correctedIndex + 1 })
    }
  }

  const keys = () => {
    if (panel.kind === 'count') {
      return (
        <StrokeCountKeys
          selected={countOnly}
          onSelect={(count) => {
            onRecord(number, { countOnly: count, strokes: [] })
            onComplete()
          }}
        />
      )
    }
    if (corrected) {
      return (
        <>
          <ClubKeys
            clubs={CLUBS}
            selected={corrected.club}
            onSelect={(club) =>
              onRecord(number, changeClub(record, correctedIndex, club))
            }
          />
          <StrokeResultKeys
            selected={corrected.result}
            hasNext={correctedIndex < strokes.length - 1}
            onSelect={correctResult}
          />
        </>
      )
    }
    if (panel.kind === 'start' || (ball === undefined && !isPlayed)) {
      const started = panel.kind === 'start' ? panel.index : strokes.length
      const previous = strokes[started - 1]
      return (
        <StartingPositionKeys
          title={
            previous?.result === 'hazard'
              ? 'Hazard, +1. Where was the ball dropped?'
              : started === strokes.length
                ? 'Where is the ball now?'
                : `Where was Stroke ${started + 1} played from?`
          }
          hasTee={previous?.starting_position === 'tee'}
          onSelect={(position) => {
            if (started < strokes.length) {
              return save(changeStart(record, started, position))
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
      const next = holes.slice(index + 1).find((hole) => !hole.isComplete)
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
    return (
      <>
        <ClubKeys clubs={CLUBS} selected={club} onSelect={setClub} />
        <StrokeResultKeys
          disabled={!club}
          onSelect={(result) => {
            if (!club || !ball || ball === 'green') return
            save(addStroke(record, { club, starting_position: ball, result }))
          }}
        />
      </>
    )
  }

  /** The button under the title, and what it does if it can be tapped. */
  const detail = (): [string, (() => void)?] => {
    if (panel.kind === 'count') {
      return [`Scorecard${shortScore(holes)}`, onOpenScorecard]
    }
    if (corrected) {
      return [
        `From: ${STARTING_POSITIONS[corrected.starting_position].name}`,
        // The first Stroke is always from the tee.
        correctedIndex > 0
          ? () => setPanel({ kind: 'start', index: correctedIndex })
          : undefined,
      ]
    }
    if (isPlayed) return ['Ball in the hole']
    if (ball === undefined || panel.kind === 'start') return ['Ball on: ?']
    if (ball === 'green') return ['Ball on: Green']
    return [
      `Ball on: ${STARTING_POSITIONS[ball].name}`,
      strokes.length > 0
        ? () => setPanel({ kind: 'start', index: strokes.length })
        : undefined,
    ]
  }

  const trail = () => {
    if (strokes.length > 0) {
      if (panel.kind === 'count') {
        return 'This will replace the Strokes here.'
      }
      return (
        <>
          {strokes.map((stroke, i) => (
            <StrokeEntry
              key={i}
              club={stroke.club}
              result={stroke.result}
              penalties={stroke.penalty_strokes}
              selected={i === correctedIndex}
              onClick={() => {
                clear()
                if (i !== correctedIndex) {
                  setPanel({ kind: 'correct stroke', index: i })
                }
              }}
            />
          ))}
          {putting && (
            <PuttingEntry
              distance={putting.first_putt_distance}
              putts={putting.putts}
              selected={panel.kind === 'correct putting'}
              onClick={() => {
                clear()
                if (panel.kind !== 'correct putting') {
                  setPanel({ kind: 'correct putting' })
                }
              }}
            />
          )}
        </>
      )
    }
    if (panel.kind === 'count') return undefined
    if (countOnly !== undefined) return 'Only the number of strokes is recorded.'
    const total = shortScore(holes)
    if (finished) return `Hole ${finished.number}: ${finished.strokes}. Total${total}`
    return total ? `Total${total}` : 'No Strokes yet'
  }

  const trailAction = () => {
    if (corrected && extraPenalty(corrected) > 0) {
      return (
        <Button
          onClick={() =>
            onRecord(number, addPenalty(record, correctedIndex, -1))
          }
        >
          −1 penalty
        </Button>
      )
    }
    const lastIndex = strokes.length - 1
    const target = corrected ? correctedIndex : lastIndex
    const isOffered = corrected || panel.kind === 'next'
    if (!isOffered || strokes[target]?.result !== 'ob') return undefined
    const isForward = strokes[target].forward_drop
    return (
      <Button
        onClick={() => save(changeResult(record, target, 'ob', !isForward))}
      >
        {isForward ? 'Replay: +1' : 'Forward drop: +2'}
      </Button>
    )
  }

  const footer = () => {
    if (panel.kind === 'count') {
      const previous = holes[index - 1]
      const following = holes[index + 1]
      return (
        <>
          <Button
            look="quiet"
            disabled={!previous}
            onClick={() => onOpenHole(previous.number)}
          >
            {previous ? `‹ Hole ${previous.number}` : 'First hole'}
          </Button>
          <Button look="quiet" onClick={clear}>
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
      )
    }
    if (corrected) {
      return (
        <>
          <Button look="quiet" onClick={clear}>
            Done
          </Button>
          <Button
            look="quiet"
            onClick={() =>
              onRecord(number, addPenalty(record, correctedIndex, 1))
            }
          >
            +1 penalty
          </Button>
          <Button
            look="quiet"
            onClick={() => save(removeStroke(record, correctedIndex))}
          >
            Remove Stroke
          </Button>
        </>
      )
    }
    const undoesHere = isHalfMade || Boolean(place) || hole.canUndo
    // Until this hole has a Stroke, a penalty belongs to the one just completed.
    const penalised = strokes.length > 0 || !finished ? hole : finished
    const penalisedStrokes = penalised.record.strokes
    return (
      <>
        <Button
          look="quiet"
          disabled={!undoesHere && !finished?.canUndo}
          onClick={undo}
        >
          {undoesHere || !finished ? 'Undo' : `Undo, hole ${finished.number}`}
        </Button>
        <Button
          look="quiet"
          disabled={penalisedStrokes.length === 0}
          onClick={() =>
            onRecord(
              penalised.number,
              addPenalty(penalised.record, penalisedStrokes.length - 1, 1),
            )
          }
        >
          {penalised === hole
            ? '+1 penalty'
            : `+1 penalty, hole ${penalised.number}`}
        </Button>
        <Button
          look="quiet"
          onClick={() => {
            clear()
            setPanel({ kind: 'count' })
          }}
        >
          Count only
        </Button>
      </>
    )
  }

  const problem =
    hole.problem ?? holes.find((other) => other.problem)?.problem
  const [detailText, onDetail] = detail()
  return (
    <EntryScreen
      title={`Hole ${number}, par ${par}`}
      detail={detailText}
      onDetail={onDetail}
      onBack={onOpenScorecard}
      strokes={hole.strokes}
      trail={trail()}
      trailAction={trailAction()}
      footer={footer()}
    >
      {problem && <ErrorAlert action={saveAgain}>{problem}</ErrorAlert>}
      {keys()}
    </EntryScreen>
  )
}
