import createClient from 'openapi-fetch'
import { auth } from '../auth'
import { settings } from '../settings'
import type { paths } from './schema'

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
