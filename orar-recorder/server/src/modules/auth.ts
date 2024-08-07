import { boolean, object, string } from 'cast.ts'
import { defModule } from '../api'
import { env } from '../env'
import { proxy } from '../proxy'

export let authModule = defModule({ name: 'auth' })
let { defAPI } = authModule

defAPI('POST', '/auth/admin/check', {
  name: 'checkAdminPassword',
  inputParser: object({
    body: object({
      password: string(),
    }),
  }),
  outputParser: object({ matched: boolean() }),
  jwt: true,
  fn(input, jwt) {
    let matched = input.body.password == env.ADMIN_PASSWORD
    if (matched) {
      proxy.device[jwt.id].admin_time ||= Date.now()
    } else {
      proxy.device[jwt.id].admin_time = null
    }
    return { matched }
  },
})

authModule.saveSDK()
