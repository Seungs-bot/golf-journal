import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ClubPicture, type ClubType } from './ClubPicture'
import { Button } from './forms'
import {
  DISTANCES,
  RESULTS,
  STARTING_POSITIONS,
  type FirstPuttDistance,
  type StartingPosition,
  type StrokeResult,
} from './places'
import './ui.css'

const keysOf = <T extends object>(object: T) =>
  Object.keys(object) as (keyof T)[]

/** The recording screen for one hole. It fills the phone and does not scroll. */
export function EntryScreen({
  title,
  detail,
  onDetail,
  onBack,
  strokes,
  trail,
  trailAction,
  footer,
  children,
}: {
  title: string
  /** Shown on a button under the title, such as where the ball is. */
  detail: string
  /** The user tapped it, such as to correct where the ball is. Leave out if they cannot. */
  onDetail?: () => void
  /** Leaves the hole for the Scorecard. */
  onBack: () => void
  /** On this hole. Leave out while nothing is recorded. */
  strokes?: number
  /**
   * What has been recorded on this hole so far, newest last: StrokeEntries, then a
   * PuttingEntry. Or a short text instead. Leave out for a stroke count only.
   */
  trail?: ReactNode
  /** A Button about the newest entry, such as the forward drop after OB. */
  trailAction?: ReactNode
  /** Two or three Buttons. */
  footer: ReactNode
  /** One or two of the groups of keys below, and an ErrorAlert if needed. */
  children: ReactNode
}) {
  const trailElement = useRef<HTMLDivElement>(null)
  const shown = useRef('')
  useEffect(() => {
    // Keep the selected entry in sight, or else the newest. Only when something changed, as
    // the user may have scrolled.
    const element = trailElement.current
    if (!element) return
    const selected = element.querySelector<HTMLElement>('[aria-pressed="true"]')
    const now = `${element.textContent}/${selected?.textContent}/${element.clientWidth}`
    if (now === shown.current) return
    shown.current = now
    element.scrollLeft = selected
      ? selected.offsetLeft - element.offsetLeft
      : element.scrollWidth
  })
  return (
    <div className="screen screen-entry">
      <header className="hole-header">
        <Button look="quiet" aria-label="Scorecard" onClick={onBack}>
          ‹
        </Button>
        <div>
          <h1>{title}</h1>
          <button
            type="button"
            className="hole-detail"
            disabled={!onDetail}
            onClick={onDetail}
          >
            {detail}
          </button>
        </div>
        <p className="stroke-count">
          <strong>{strokes ?? '–'}</strong> {strokes === 1 ? 'stroke' : 'strokes'}
        </p>
      </header>
      <main className="entry-body">
        {trail !== undefined && (
          <div className="trail">
            <div ref={trailElement} className="trail-entries">
              {trail}
            </div>
            {trailAction}
          </div>
        )}
        {children}
      </main>
      <footer className="entry-footer">{footer}</footer>
    </div>
  )
}

/** A Stroke in the trail. Tapping it selects it for a correction. */
export function StrokeEntry({
  club,
  result,
  penalties,
  selected,
  onClick,
}: {
  club: string
  result: StrokeResult
  penalties: number
  selected: boolean
  onClick: () => void
}) {
  return (
    <TrailEntry selected={selected} onClick={onClick}>
      {club} › {RESULTS[result].name}
      {penalties > 0 && ` +${penalties}`}
    </TrailEntry>
  )
}

/** All the putts, at the end of the trail. Tapping it selects it for a correction. */
export function PuttingEntry({
  distance,
  putts,
  selected,
  onClick,
}: {
  distance: FirstPuttDistance
  putts: number
  selected: boolean
  onClick: () => void
}) {
  return (
    <TrailEntry selected={selected} onClick={onClick}>
      {DISTANCES[distance].name}, {putts} {putts === 1 ? 'putt' : 'putts'}
    </TrailEntry>
  )
}

export function ClubKeys<Name extends string>({
  clubs,
  selected,
  onSelect,
}: {
  clubs: { name: Name; type: ClubType }[]
  /** The selected club's name. */
  selected?: Name
  onSelect: (name: Name) => void
}) {
  return (
    <KeyGroup title="Club" columns={5} height={3}>
      {clubs.map(({ name, type }) => (
        <button
          type="button"
          key={name}
          className={`key key-club ${name.length > 3 ? 'long-name' : ''}`}
          aria-pressed={selected === name}
          onClick={() => onSelect(name)}
        >
          <ClubPicture type={type} />
          <span>{name}</span>
        </button>
      ))}
    </KeyGroup>
  )
}

export function StrokeResultKeys({
  selected,
  disabled,
  hasNext,
  onSelect,
}: {
  /** What is recorded now, when correcting a Stroke. */
  selected?: StrokeResult
  /** No club is selected yet. */
  disabled?: boolean
  /** Another Stroke follows, so this one cannot have reached the green or the hole. */
  hasNext?: boolean
  onSelect: (result: StrokeResult) => void
}) {
  return (
    <KeyGroup title="Where did it finish?" columns={4} height={2.7}>
      {keysOf(RESULTS).map((result) => (
        <PhotoKey
          key={result}
          photo={RESULTS[result].photo}
          colour={RESULTS[result].colour}
          selected={selected && selected === result}
          disabled={
            disabled || (hasNext && (result === 'green' || result === 'holed'))
          }
          onClick={() => onSelect(result)}
        >
          {RESULTS[result].name}
        </PhotoKey>
      ))}
    </KeyGroup>
  )
}

/** Where a Stroke starts, when that does not follow from the one before. */
export function StartingPositionKeys({
  title,
  hasTee,
  onSelect,
}: {
  title: string
  /** Whether the ball can be back on the tee. */
  hasTee: boolean
  onSelect: (position: StartingPosition) => void
}) {
  return (
    <KeyGroup title={title} columns={2} height={1}>
      {keysOf(STARTING_POSITIONS)
        .filter((position) => hasTee || position !== 'tee')
        .map((position) => (
          <PhotoKey
            key={position}
            photo={STARTING_POSITIONS[position].photo}
            colour={STARTING_POSITIONS[position].colour}
            onClick={() => onSelect(position)}
          >
            {STARTING_POSITIONS[position].name}
          </PhotoKey>
        ))}
    </KeyGroup>
  )
}

export function FirstPuttDistanceKeys({
  selected,
  onSelect,
}: {
  selected?: FirstPuttDistance
  onSelect: (distance: FirstPuttDistance) => void
}) {
  return (
    <KeyGroup title="First Putt Distance" columns={3} height={1.2}>
      {keysOf(DISTANCES).map((distance) => (
        <PhotoKey
          key={distance}
          photo={DISTANCES[distance].photo}
          selected={selected === distance}
          onClick={() => onSelect(distance)}
        >
          {DISTANCES[distance].name} <small>{DISTANCES[distance].range}</small>
        </PhotoKey>
      ))}
    </KeyGroup>
  )
}

/** 1, 2, 3 and 4+. After 4+, show ExactPuttsKeys instead. */
export function PuttsKeys({
  disabled,
  onSelect,
}: {
  /** No First Putt Distance is selected yet. */
  disabled: boolean
  onSelect: (putts: 1 | 2 | 3 | '4+') => void
}) {
  return (
    <KeyGroup title="Putts" columns={4} height={1}>
      {([1, 2, 3, '4+'] as const).map((putts, i) => (
        <NumberKey
          key={putts}
          disabled={disabled}
          onClick={() => onSelect(putts)}
        >
          {putts}
          <Balls count={i + 1} />
        </NumberKey>
      ))}
    </KeyGroup>
  )
}

export function ExactPuttsKeys({
  onSelect,
}: {
  onSelect: (putts: number) => void
}) {
  return (
    <KeyGroup title="Exactly how many putts?" columns={3} height={1}>
      {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((putts) => (
        <NumberKey key={putts} onClick={() => onSelect(putts)}>
          {putts}
        </NumberKey>
      ))}
    </KeyGroup>
  )
}

/** The last one that takes a single tap. */
const HIGHEST_COMMON_COUNT = 11
/** The API accepts no more than this. */
const HIGHEST_COUNT = 30

/** The number of strokes for a whole hole: 1 to 11 at once, and up to 30 after one more tap. */
export function StrokeCountKeys({
  selected,
  onSelect,
}: {
  /** What is recorded now. */
  selected?: number
  onSelect: (strokes: number) => void
}) {
  const [high, setHigh] = useState((selected ?? 0) > HIGHEST_COMMON_COUNT)
  const first = high ? HIGHEST_COMMON_COUNT + 1 : 1
  const last = high ? HIGHEST_COUNT : HIGHEST_COMMON_COUNT
  return (
    <KeyGroup title="How many strokes?" columns={high ? 5 : 4} height={1}>
      {Array.from({ length: last - first + 1 }, (_, i) => first + i).map(
        (strokes) => (
          <NumberKey
            key={strokes}
            selected={selected === strokes}
            onClick={() => onSelect(strokes)}
          >
            {strokes}
          </NumberKey>
        ),
      )}
      <NumberKey onClick={() => setHigh(!high)}>
        <small>
          {high ? `1-${HIGHEST_COMMON_COUNT}` : `${HIGHEST_COMMON_COUNT + 1}+`}
        </small>
      </NumberKey>
    </KeyGroup>
  )
}

/** A titled grid of keys. `height` is its share of the space left on the screen. */
function KeyGroup({
  title,
  columns,
  height,
  children,
}: {
  title: string
  columns: number
  height: number
  children: ReactNode
}) {
  const id = useId()
  return (
    <section
      className="key-group"
      style={{ flex: height }}
      aria-labelledby={id}
    >
      <h2 id={id}>{title}</h2>
      <div
        className="key-grid"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {children}
      </div>
    </section>
  )
}

function TrailEntry({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="trail-entry"
      aria-pressed={selected}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function NumberKey({
  selected,
  disabled,
  onClick,
  children,
}: {
  /** Leave out for a key that acts at once instead of staying selected. */
  selected?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="key key-number"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function PhotoKey({
  photo,
  colour,
  selected,
  disabled,
  onClick,
  children,
}: {
  photo: string
  colour?: string
  /** Leave out for a key that acts at once instead of staying selected. */
  selected?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="key key-photo"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      <img src={photo} alt="" draggable={false} />
      <span style={colour ? { borderBottomColor: colour } : { borderBottom: 0 }}>
        {children}
      </span>
    </button>
  )
}

function Balls({ count }: { count: number }) {
  return (
    <svg viewBox={`0 0 ${count * 18} 16`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <circle key={i} cx={i * 18 + 9} cy="8" r="6.5" />
      ))}
    </svg>
  )
}
