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

/** Calls our API as the signed-in user. Paths and results are typed from its schema. */
export const api = createClient<paths>({ baseUrl: settings.apiUrl })

api.use({
  async onRequest({ request }) {
    const { data } = await auth.getSession()
    if (data.session) {
      request.headers.set('Authorization', `Bearer ${data.session.access_token}`)
    }
  },
})
