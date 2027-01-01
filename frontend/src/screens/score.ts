import type { Hole } from './useRound'

/** The total, and the score against par, of the complete holes. */
function scoreSoFar(holes: Hole[]) {
  let total = 0
  let againstPar = 0
  let recorded = 0
  for (const { strokes, par, isComplete } of holes) {
    if (strokes === undefined || !isComplete) continue
    total += strokes
    againstPar += strokes - par
    recorded += 1
  }
  return { total, againstPar, recorded }
}

/** Such as ": 34 (+14)", to follow a word. Empty if no hole is complete. */
export function shortScore(holes: Hole[]): string {
  const { total, againstPar, recorded } = scoreSoFar(holes)
  if (recorded === 0) return ''
  const difference =
    againstPar > 0 ? `+${againstPar}` : againstPar < 0 ? `−${-againstPar}` : 'par'
  return `: ${total} (${difference})`
}

export function longScore(holes: Hole[]): string {
  const { total, againstPar, recorded } = scoreSoFar(holes)
  if (recorded === 0) return 'No holes recorded yet'
  const difference =
    againstPar > 0
      ? `${againstPar} over par`
      : againstPar < 0
        ? `${-againstPar} under par`
        : 'level with par'
  return `${total} ${total === 1 ? 'stroke' : 'strokes'}, ${difference} after ${recorded} ${recorded === 1 ? 'hole' : 'holes'}`
}
