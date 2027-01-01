import { api } from '../api/client'
import { useLoaded } from '../api/useLoaded'

const loadClubSet = () => api.GET('/me/club-set')

/** The Club Set that the user's Rounds begin with. */
export const useSavedClubSet = () => useLoaded(loadClubSet)
