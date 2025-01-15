import { array, object, string, values } from 'cast.ts'
import { defModule } from '../api'
import { extract_lines } from '@beenotung/tslib/string'

export let sEMGModule = defModule({ name: 'sEMG' })
let { defAPI } = sEMGModule

let types = extract_lines(`
B1
B2
B3
C1
C2(1)
C2(2)
C2(3)
C2(4)
C2(5)
C2(6)
C3
C4(1)
C4(2)
C4(3)
C4(4)
C4(5)
C4(6)
D1(1)
D1(2)
D1(3)
D2(1)
D2(2)
D2(3)
D2(4)
D2(5)
D2(6)
`)

defAPI('GET', '/sEMG/types', {
  name: 'getsEMGTypes',
  inputParser: object({}),
  outputParser: object({
    types: array(string()),
  }),
  jwt: false,
  fn(input) {
    return { types }
  },
})

defAPI('POST', '/sEMG/upload', {
  name: 'uploadsEMG',
  inputParser: object({
    body: object({
      files: array(
        object({
          sampler_code: string(),
          timestamp: string(),
          action_type: string(),
        }),
      ),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    return {}
  },
})

sEMGModule.saveSDK()
