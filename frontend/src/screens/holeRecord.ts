import type { Schemas } from '../api/client'

// The rules for recording a hole. The API checks the same ones and keeps the official count.

export type Stroke = Schemas['StrokeDetails']
type StartingPosition = Stroke['starting_position']

/** What is recorded on a hole: Strokes, or only how many there were, or nothing yet. */
export interface HoleRecord {
  /** Set only on a Count-only Hole. */
  countOnly?: number
  strokes: Stroke[]
  /** All the putts at once, which completes the hole. */
  putting?: Schemas['Putting']
}

export const NOTHING: HoleRecord = { strokes: [] }

export const isEmpty = ({ countOnly, strokes }: HoleRecord) =>
  countOnly === undefined && strokes.length === 0

/** Whether two records say the same, however they were made. */
export function isSame(a: HoleRecord, b: HoleRecord): boolean {
  const content = ({ countOnly, strokes, putting }: HoleRecord) =>
    JSON.stringify([
      countOnly,
      strokes.map((stroke) => [
        stroke.club,
        stroke.starting_position,
        stroke.result,
        stroke.penalty_strokes,
        stroke.forward_drop,
      ]),
      putting?.first_putt_distance,
      putting?.putts,
    ])
  return content(a) === content(b)
}

/** So far, with putts and Penalty Strokes. */
export const strokeCount = ({ countOnly, strokes, putting }: HoleRecord) =>
  countOnly ??
  strokes.reduce((total, stroke) => total + 1 + stroke.penalty_strokes, 0) +
    (putting?.putts ?? 0)

/** Whether the ball is in the hole. */
export const isComplete = ({ countOnly, strokes, putting }: HoleRecord) =>
  countOnly !== undefined ||
  putting !== undefined ||
  strokes.at(-1)?.result === 'holed'

/** Where the next Stroke starts. `undefined` if only the Recorder knows, as after a hazard. */
export function ballOn(strokes: Stroke[]): StartingPosition | 'green' | undefined {
  const last = strokes.at(-1)
  return last ? positionAfter(last) : 'tee'
}

function positionAfter(stroke: Stroke): StartingPosition | 'green' | undefined {
  switch (stroke.result) {
    case 'ob':
      return stroke.forward_drop ? 'fairway' : stroke.starting_position
    case 'hazard':
    case 'holed':
      return undefined
    default:
      return stroke.result
  }
}

/** The Penalty Strokes that follow from the result itself. */
function automaticPenalty({ result, forward_drop }: Stroke): number {
  if (result === 'ob') return forward_drop ? 2 : 1
  return result === 'hazard' ? 1 : 0
}

/** Those added with "+1 penalty". */
export const extraPenalty = (stroke: Stroke) =>
  stroke.penalty_strokes - automaticPenalty(stroke)

export function addStroke(
  { strokes }: HoleRecord,
  stroke: Pick<Stroke, 'club' | 'starting_position' | 'result'>,
): HoleRecord {
  const added = { ...stroke, penalty_strokes: 0, forward_drop: false }
  added.penalty_strokes = automaticPenalty(added)
  return { strokes: [...strokes, added] }
}

export const changeClub = (
  hole: HoleRecord,
  index: number,
  club: Stroke['club'],
): HoleRecord => ({
  ...hole,
  strokes: hole.strokes.with(index, { ...hole.strokes[index], club }),
})

/** Adds Penalty Strokes to a Stroke, or takes them away. */
export function addPenalty(
  hole: HoleRecord,
  index: number,
  change: 1 | -1,
): HoleRecord {
  const stroke = hole.strokes[index]
  const penalty_strokes = stroke.penalty_strokes + change
  return {
    ...hole,
    strokes: hole.strokes.with(index, { ...stroke, penalty_strokes }),
  }
}

/** Corrects where a Stroke finished. The next one then starts from there. */
export function changeResult(
  hole: HoleRecord,
  index: number,
  result: Stroke['result'],
  forward_drop = false,
): HoleRecord {
  const before = hole.strokes[index]
  const changed = { ...before, result, forward_drop }
  changed.penalty_strokes = extraPenalty(before) + automaticPenalty(changed)
  const strokes = hole.strokes.with(index, changed)
  const position = positionAfter(changed)
  return withStrokes(
    hole,
    position && position !== 'green'
      ? startFrom(strokes, index + 1, position)
      : strokes,
  )
}

/** Corrects where a Stroke was played from. */
export const changeStart = (
  hole: HoleRecord,
  index: number,
  position: StartingPosition,
): HoleRecord => ({ ...hole, strokes: startFrom(hole.strokes, index, position) })

export function removeStroke(hole: HoleRecord, index: number): HoleRecord {
  const { starting_position } = hole.strokes[index]
  return withStrokes(
    hole,
    startFrom(hole.strokes.toSpliced(index, 1), index, starting_position),
  )
}

/** What to go back to when it is no longer known what was there before. */
export function withoutLastEntry(hole: HoleRecord): HoleRecord {
  const { strokes, putting } = hole
  const last = strokes.at(-1)
  if (!last) return NOTHING
  if (putting) return { strokes }
  if (extraPenalty(last) > 0) return addPenalty(hole, strokes.length - 1, -1)
  return { strokes: strokes.slice(0, -1) }
}

/** Does nothing if there is no such Stroke. */
function startFrom(
  strokes: Stroke[],
  index: number,
  starting_position: StartingPosition,
): Stroke[] {
  const stroke = strokes[index]
  if (!stroke) return strokes
  const moved = strokes.with(index, { ...stroke, starting_position })
  // After OB the next one is replayed from the same place, so it moves too.
  return stroke.result === 'ob' && !stroke.forward_drop
    ? startFrom(moved, index + 1, starting_position)
    : moved
}

/** Putting only stays if the ball still reached the green. */
const withStrokes = ({ putting }: HoleRecord, strokes: Stroke[]): HoleRecord => ({
  strokes,
  putting: strokes.at(-1)?.result === 'green' ? putting : undefined,
})
