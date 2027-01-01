import type { Hole } from './useRound'

/** The total, and the score against par, of the complete holes. */
export function scoreSoFar(holes: Hole[]) {
  let total = 0
  let againstPar = 0
  let completed = 0
  for (const { strokeCount, par, isComplete } of holes) {
    if (strokeCount === undefined || !isComplete) continue
    total += strokeCount
    againstPar += strokeCount - par
    completed += 1
  }
  return { total, againstPar, completed }
}

/** Such as ": 34 (+14)", to follow a word. Empty if no hole is complete. */
export function shortScore(holes: Hole[]): string {
  const { total, againstPar, completed } = scoreSoFar(holes)
  if (completed === 0) return ''
  const difference =
    againstPar > 0 ? `+${againstPar}` : againstPar < 0 ? `−${-againstPar}` : 'par'
  return `: ${total} (${difference})`
}

/** Such as "1 hole" or "9 holes". */
export const holeCount = (count: number) =>
  `${count} ${count === 1 ? 'hole' : 'holes'}`

/** Such as "1 stroke" or "5 strokes". */
export const strokesText = (count: number) =>
  `${count} ${count === 1 ? 'stroke' : 'strokes'}`

/** Those not complete, even if partly recorded. */
export const missingHoles = (holes: Hole[]) =>
  holes.filter((hole) => !hole.isComplete)

/** Such as "2 holes are missing: 7 and 9." Empty if every hole is complete. */
export function missingHolesText(holes: Hole[]): string {
  const missing = missingHoles(holes)
  const numbers = missing.map((hole) => String(hole.number))
  if (missing.length === 0) return ''
  if (missing.length === 1) return `Hole ${numbers[0]} is missing.`
  const list = new Intl.ListFormat('en-GB').format(numbers)
  return `${holeCount(missing.length)} are missing: ${list}.`
}

export function longScore(holes: Hole[]): string {
  const { total, againstPar, completed } = scoreSoFar(holes)
  if (completed === 0) return 'No holes completed yet'
  const difference =
    againstPar > 0
      ? `${againstPar} over par`
      : againstPar < 0
        ? `${-againstPar} under par`
        : 'level with par'
  return `${strokesText(total)}, ${difference} after ${holeCount(completed)}`
}
