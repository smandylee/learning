import { id, object, string } from 'cast.ts'
import { defModule } from '../api'
import { proxy } from '../proxy'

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
    device_id: id(),
  }),
  jwt: false,
  fn(input) {
    let device_id = proxy.device.push({ user_agent: input.body.user_agent })
    return { device_id }
  },
})

defAPI('POST', '/devices/error', {
  name: 'reportError',
  inputParser: object({
    body: object({
      device_id: id(),
      error: string(),
      name: string(),
      message: string(),
      stack: string(),
    }),
  }),
  outputParser: object({
    error_id: id(),
  }),
  jwt: false,
  fn(input) {
    let error_id = proxy.error.push(input.body)
    return { error_id }
  },
})

deviceModule.saveSDK()
