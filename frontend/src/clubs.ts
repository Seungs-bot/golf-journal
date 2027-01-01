import type { Schemas } from './api/client'
import type { ClubType } from './ui/ClubPicture'
import type { StartingPosition } from './ui/places'

export type ClubName = Schemas['StrokeDetails']['club']

interface Club {
  name: ClubName
  type: ClubType
}

/** Every club the API knows, by type and then from longest to shortest. */
export const CLUBS: Club[] = [
  { name: 'Driver', type: 'driver' },
  { name: '3W', type: 'wood' },
  { name: '4W', type: 'wood' },
  { name: '5W', type: 'wood' },
  { name: '7W', type: 'wood' },
  { name: '9W', type: 'wood' },
  { name: '2H', type: 'hybrid' },
  { name: '3H', type: 'hybrid' },
  { name: '4H', type: 'hybrid' },
  { name: '5H', type: 'hybrid' },
  { name: '6H', type: 'hybrid' },
  { name: '7H', type: 'hybrid' },
  { name: '2i', type: 'iron' },
  { name: '3i', type: 'iron' },
  { name: '4i', type: 'iron' },
  { name: '5i', type: 'iron' },
  { name: '6i', type: 'iron' },
  { name: '7i', type: 'iron' },
  { name: '8i', type: 'iron' },
  { name: '9i', type: 'iron' },
  { name: 'PW', type: 'wedge' },
  { name: 'GW', type: 'wedge' },
  { name: 'SW', type: 'wedge' },
  { name: 'LW', type: 'wedge' },
  { name: 'Putter', type: 'putter' },
]

/**
 * What a new user starts with, which the API decides. Only needed for Rounds that were stored on
 * a phone before there were Club Sets, and for samples.
 */
export const STANDARD_CLUB_SET: ClubName[] = [
  'Driver', '3W', '5W', '4H', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW', 'Putter',
]

/** The rules of golf allow no more, and they just fit on the recording screen. */
const MOST_CLUBS = 14

/** Such as "14 clubs". */
export const clubCount = ({ length }: ClubName[]) =>
  `${length} ${length === 1 ? 'club' : 'clubs'}`

/** What stops this from being a Club Set. `undefined` if nothing does. */
export function clubSetProblem(names: ClubName[]): string | undefined {
  if (names.length === 0) return 'Choose at least one club.'
  if (names.length <= MOST_CLUBS) return undefined
  return `${names.length - MOST_CLUBS} too many. The rules of golf allow ${MOST_CLUBS}.`
}

/** The types of club in the order they are likely from each place. */
const LIKELY: Record<StartingPosition | 'par 3 tee', ClubType[]> = {
  tee: ['driver', 'wood', 'hybrid', 'iron', 'wedge', 'putter'],
  'par 3 tee': ['iron', 'wedge', 'hybrid', 'wood', 'driver', 'putter'],
  fairway: ['iron', 'wedge', 'hybrid', 'wood', 'putter', 'driver'],
  rough: ['iron', 'wedge', 'hybrid', 'wood', 'putter', 'driver'],
  bunker: ['wedge', 'iron', 'hybrid', 'wood', 'putter', 'driver'],
  edge: ['putter', 'wedge', 'iron', 'hybrid', 'wood', 'driver'],
}

/** The clubs to offer for a Stroke, the likely ones first. */
export function clubsFor(
  names: ClubName[],
  position: StartingPosition,
  par: number,
): Club[] {
  const types = LIKELY[position === 'tee' && par === 3 ? 'par 3 tee' : position]
  const clubs = CLUBS.filter(({ name }) => names.includes(name))
  // Near the green, the shortest club of each type is the likeliest.
  if (position === 'bunker' || position === 'edge') clubs.reverse()
  return types.flatMap((type) => clubs.filter((club) => club.type === type))
}
