import { id, nullable, object, optional, string } from 'cast.ts'
import { defModule } from '../api'
import { proxy } from '../proxy'
import { randomUUID } from 'crypto'
import { server_version } from '../server-version'

export let deviceModule = defModule({ name: 'device' })
let { defAPI } = deviceModule

defAPI('POST', '/devices', {
  name: 'registerDevice',
  inputParser: object({
    body: object({
      user_agent: string(),
    }),
  }),
  outputParser: object({
    device_token: string(),
  }),
  jwt: false,
  fn(input) {
    let token = randomUUID()
    proxy.device.push({
      user_agent: input.body.user_agent,
      token,
      admin_time: null,
    })
    return { device_token: token }
  },
})

defAPI('POST', '/devices/error', {
  name: 'reportError',
  inputParser: object({
    body: object({
      error: string(),
      // no name, message, stack for string error
      name: nullable(string()),
      message: nullable(string()),
      stack: nullable(string()),
      client_version: string(),
    }),
  }),
  outputParser: object({
    error_id: id(),
  }),
  jwt: true,
  fn(input, jwt) {
    let error_id = proxy.error.push({
      device_id: jwt.id,
      error: input.body.error,
      name: input.body.name,
      message: input.body.message,
      stack: input.body.stack,
      client_version: input.body.client_version,
      server_version,
    })
    return { error_id }
  },
})

defAPI('POST', '/devices/version', {
  name: 'checkVersion',
  inputParser: object({
    body: object({
      client_version: string(),
    }),
  }),
  outputParser: object({
    server_version: string(),
  }),
  jwt: true,
  fn(input) {
    return { server_version }
  },
})

deviceModule.saveSDK()
