import type { Hole } from './useRound'

/** The total, and the score against par, of the complete holes. */
function scoreSoFar(holes: Hole[]) {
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

/** Such as "2 holes are missing: 7 and 9." Empty if every hole is complete. */
export function missingHoles(holes: Hole[]): string {
  const missing = holes.filter((hole) => !hole.isComplete)
  const numbers = missing.map((hole) => String(hole.number))
  if (missing.length === 0) return ''
  if (missing.length === 1) return `Hole ${numbers[0]} is missing.`
  const list = new Intl.ListFormat('en-GB').format(numbers)
  return `${missing.length} holes are missing: ${list}.`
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
  return `${total} ${total === 1 ? 'stroke' : 'strokes'}, ${difference} after ${completed} ${completed === 1 ? 'hole' : 'holes'}`
}
