import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ClubPicture, type ClubType } from './ClubPicture'
import bunker from './photos/bunker.webp'
import edge from './photos/edge.webp'
import fairway from './photos/fairway.webp'
import green from './photos/green.webp'
import hazard from './photos/hazard.webp'
import holed from './photos/holed.webp'
import ob from './photos/ob.webp'
import rough from './photos/rough.webp'
import './ui.css'

// In the order shown. Each colour is in theme.css.
const RESULTS = {
  fairway: { name: 'Fairway', photo: fairway, colour: 'var(--result-fairway)' },
  rough: { name: 'Rough', photo: rough, colour: 'var(--result-rough)' },
  bunker: { name: 'Bunker', photo: bunker, colour: 'var(--result-bunker)' },
  edge: { name: 'Edge of green', photo: edge, colour: 'var(--result-edge)' },
  green: { name: 'Green', photo: green, colour: 'var(--result-green)' },
  hazard: { name: 'Hazard', photo: hazard, colour: 'var(--result-hazard)' },
  ob: { name: 'OB / lost', photo: ob, colour: 'var(--result-ob)' },
  holed: { name: 'Holed', photo: holed, colour: 'var(--result-holed)' },
}
export type StrokeResult = keyof typeof RESULTS

const DISTANCES = {
  short: { name: 'Short', range: 'under 2m', photo: holed },
  medium: { name: 'Medium', range: '2-8m', photo: green },
  long: { name: 'Long', range: 'over 8m', photo: edge },
}
export type FirstPuttDistance = keyof typeof DISTANCES

export interface Club {
  name: string
  type: ClubType
}

const keysOf = <T extends object>(object: T) =>
  Object.keys(object) as (keyof T)[]

/** The recording screen for one hole. It fills the phone and does not scroll. */
export function EntryScreen({
  title,
  detail,
  onDetail,
  strokes,
  trail,
  trailAction,
  footer,
  children,
}: {
  title: string
  /** Shown on a button under the title, such as where the ball is. */
  detail: string
  /** The user tapped it, such as to correct where the ball is. */
  onDetail: () => void
  /** On this hole. Leave out while nothing is recorded. */
  strokes?: number
  /** What has been recorded on this hole so far, newest last. Leave out for a stroke count only. */
  trail?: string
  /** A Button about the newest entry, such as the forward drop after OB. */
  trailAction?: ReactNode
  /** Two Buttons. */
  footer: ReactNode
  /** One or two of the groups of keys below, and an ErrorAlert if needed. */
  children: ReactNode
}) {
  const trailElement = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    // Keep the newest entry in sight.
    const element = trailElement.current
    if (element) element.scrollLeft = element.scrollWidth
  }, [trail, trailAction])
  return (
    <div className="screen screen-entry">
      <header className="hole-header">
        <div>
          <h1>{title}</h1>
          <button type="button" className="hole-detail" onClick={onDetail}>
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
            <p ref={trailElement}>{trail}</p>
            {trailAction}
          </div>
        )}
        {children}
      </main>
      <footer className="entry-footer">{footer}</footer>
    </div>
  )
}

export function ClubKeys({
  clubs,
  selected,
  onSelect,
}: {
  clubs: Club[]
  /** The selected club's name. */
  selected?: string
  onSelect: (name: string) => void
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
  disabled,
  onSelect,
}: {
  /** No club is selected yet. */
  disabled: boolean
  onSelect: (result: StrokeResult) => void
}) {
  return (
    <KeyGroup title="Where did it finish?" columns={4} height={2.7}>
      {keysOf(RESULTS).map((result) => (
        <PhotoKey
          key={result}
          photo={RESULTS[result].photo}
          colour={RESULTS[result].colour}
          disabled={disabled}
          onClick={() => onSelect(result)}
        >
          {RESULTS[result].name}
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
  disabled,
  onSelect,
}: {
  /** What is recorded now. */
  selected?: number
  disabled: boolean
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
            disabled={disabled}
            onClick={() => onSelect(strokes)}
          >
            {strokes}
          </NumberKey>
        ),
      )}
      <NumberKey disabled={disabled} onClick={() => setHigh(!high)}>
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
