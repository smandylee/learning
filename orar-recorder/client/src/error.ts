import { reportError } from './api/device'
import { client_version } from './client-version'

export async function submitError(error: Error) {
  await reportError({
    body: {
      error: String(error),
      name: error.name,
      message: error.message,
      stack: error.stack || null,
      client_version,
    },
  })
}
