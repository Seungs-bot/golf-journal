import { useId, type CSSProperties, type ReactNode } from 'react'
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

const RESULTS = {
  fairway: { name: 'Fairway', photo: fairway },
  rough: { name: 'Rough', photo: rough },
  bunker: { name: 'Bunker', photo: bunker },
  edge: { name: 'Edge of green', photo: edge },
  green: { name: 'Green', photo: green },
  hazard: { name: 'Hazard', photo: hazard },
  ob: { name: 'OB / lost', photo: ob },
  holed: { name: 'Holed', photo: holed },
}
export type StrokeResult = keyof typeof RESULTS

const DISTANCES = {
  short: { name: 'Short', range: 'under 2m', photo: holed },
  medium: { name: 'Medium', range: '2-8m', photo: green },
  long: { name: 'Long', range: 'over 8m', photo: edge },
}
export type FirstPuttDistance = keyof typeof DISTANCES

/** The recording screen for one hole. It fills the phone and does not scroll. */
export function EntryScreen({
  title,
  ballOn,
  strokes,
  trail,
  footer,
  children,
}: {
  title: string
  ballOn: string
  strokes: number
  /** What has been recorded on this hole so far. */
  trail: string
  /** Two buttons. */
  footer: ReactNode
  /** KeyGroups. */
  children: ReactNode
}) {
  return (
    <div className="screen screen-entry">
      <header className="hole-header">
        <div>
          <h1>{title}</h1>
          <p>Ball on: {ballOn}</p>
        </div>
        <p className="stroke-count">
          <strong>{strokes}</strong> {strokes === 1 ? 'stroke' : 'strokes'}
        </p>
      </header>
      <main className="entry-body">
        <p className="trail">{trail}</p>
        {children}
      </main>
      <footer className="entry-footer">{footer}</footer>
    </div>
  )
}

/** A titled grid of keys. `height` is its share of the space left on the screen. */
export function KeyGroup({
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

interface KeyProps {
  disabled?: boolean
  onClick: () => void
}

export function ClubKey({
  name,
  type,
  selected,
  ...button
}: KeyProps & { name: string; type: ClubType; selected: boolean }) {
  return (
    <button
      type="button"
      className={`key key-club ${name.length > 3 ? 'long-name' : ''}`}
      aria-pressed={selected}
      {...button}
    >
      <ClubPicture type={type} />
      <span>{name}</span>
    </button>
  )
}

export function StrokeResultKey({
  result,
  ...button
}: KeyProps & { result: StrokeResult }) {
  const { name, photo } = RESULTS[result]
  const colour = { '--result-colour': `var(--${result})` } as CSSProperties
  return (
    <button type="button" className="key key-photo" style={colour} {...button}>
      <img src={photo} alt="" draggable={false} />
      <span>{name}</span>
    </button>
  )
}

export function FirstPuttDistanceKey({
  distance,
  selected,
  ...button
}: KeyProps & { distance: FirstPuttDistance; selected: boolean }) {
  const { name, range, photo } = DISTANCES[distance]
  return (
    <button
      type="button"
      className="key key-photo"
      aria-pressed={selected}
      {...button}
    >
      <img src={photo} alt="" draggable={false} />
      <span>
        {name} <small>{range}</small>
      </span>
    </button>
  )
}

/** One to three putts, or `4+`, which asks for the exact number next. */
export function PuttsKey({
  putts,
  ...button
}: KeyProps & { putts: 1 | 2 | 3 | '4+' }) {
  const balls = putts === '4+' ? 4 : putts
  return (
    <button type="button" className="key key-putts" {...button}>
      <strong>{putts}</strong>
      <svg viewBox={`0 0 ${balls * 18} 16`} aria-hidden="true">
        {Array.from({ length: balls }, (_, i) => (
          <circle
            key={i}
            cx={i * 18 + 9}
            cy="8"
            r="6.5"
            fill="#fff"
            stroke="#5f6c72"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    </button>
  )
}
