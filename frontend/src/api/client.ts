import createClient from 'openapi-fetch'
import { auth } from '../auth'
import { settings } from '../settings'
import type { components, paths } from './schema'

/** The shapes of what the API takes and returns. */
export type Schemas = components['schemas']

/** The API's own reason for a refusal. `undefined` if it only found problems with the details. */
export function refusalText(
  error: Schemas['HTTPValidationError'] | undefined,
): string | undefined {
  // The schema only describes problems with the details. Other refusals are text.
  const detail: Schemas['ValidationError'][] | string | undefined =
    error?.detail
  return typeof detail === 'string' ? detail : undefined
}

/** How long to wait for an answer. Signal on a course can be too weak to fail outright. */
const TIMEOUT_MS = 15_000

/**
 * Calls our API as the signed-in user. Paths and results are typed from its schema.
 * Throws if no answer came, which without signal is at once.
 */
export const api = createClient<paths>({
  baseUrl: settings.apiUrl,
  fetch: (request) => fetch(request, { signal: AbortSignal.timeout(TIMEOUT_MS) }),
})

api.use({
  async onRequest({ request }) {
    // Otherwise renewing the login would be tried for up to 30 seconds first.
    if (!navigator.onLine) throw new Error('No signal')
    const { data, error } = await auth.getSession()
    if (error) throw error
    if (data.session) {
      request.headers.set('Authorization', `Bearer ${data.session.access_token}`)
    }
  },
})
