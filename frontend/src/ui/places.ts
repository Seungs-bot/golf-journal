import bunker from './photos/bunker.webp'
import course from './photos/course.webp'
import edge from './photos/edge.webp'
import fairway from './photos/fairway.webp'
import green from './photos/green.webp'
import hazard from './photos/hazard.webp'
import holed from './photos/holed.webp'
import ob from './photos/ob.webp'
import rough from './photos/rough.webp'

// Everything is in the order shown. Each colour is in theme.css.

/** Where a Stroke can finish. */
export const RESULTS = {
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

/** Where a Stroke can start. Putts are not recorded as Strokes, so never the green. */
export const STARTING_POSITIONS = {
  tee: { name: 'Tee', photo: course, colour: undefined },
  fairway: RESULTS.fairway,
  rough: RESULTS.rough,
  bunker: RESULTS.bunker,
  edge: RESULTS.edge,
}
export type StartingPosition = keyof typeof STARTING_POSITIONS

export const DISTANCES = {
  short: { name: 'Short', range: 'under 2m', photo: holed },
  medium: { name: 'Medium', range: '2-8m', photo: green },
  long: { name: 'Long', range: 'over 8m', photo: edge },
}
export type FirstPuttDistance = keyof typeof DISTANCES
