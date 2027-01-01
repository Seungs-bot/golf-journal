import type { Schemas } from './api/client'
import type { ClubType } from './ui/ClubPicture'

type ClubName = Schemas['StrokeDetails']['club']

/** Every club the API knows, from longest to shortest, with the picture for each. */
export const CLUBS: { name: ClubName; type: ClubType }[] = [
  { name: 'Driver', type: 'driver' },
  { name: '3W', type: 'wood' },
  { name: '5W', type: 'wood' },
  { name: '4H', type: 'hybrid' },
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
