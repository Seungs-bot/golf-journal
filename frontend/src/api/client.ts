import createClient from 'openapi-fetch'
import { auth } from '../auth'
import { settings } from '../settings'
import type { components, paths } from './schema'

/** The shapes of what the API takes and returns. */
export type Schemas = components['schemas']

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
