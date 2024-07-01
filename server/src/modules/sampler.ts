import { boolean, id, object, string } from 'cast.ts'
import { defModule } from '../api'
import { find } from 'better-sqlite3-proxy'
import { proxy } from '../proxy'

export let samplerModule = defModule({ name: 'sampler' })
let { defAPI } = samplerModule

defAPI('GET', '/samplers/:code', {
  name: 'checkSamplerCode',
  inputParser: object({
    params: object({
      code: string(),
    }),
  }),
  outputParser: object({ found: boolean() }),
  jwt: false,
  fn(input) {
    let row = find(proxy.sampler, { code: input.params.code })
    return { found: !!row }
  },
})

samplerModule.saveSDK()
