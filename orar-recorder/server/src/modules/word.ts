import { array, object, string, values } from 'cast.ts'
import { defModule } from '../api'
import { filter, find } from 'better-sqlite3-proxy'
import { proxy } from '../proxy'

export let wordModule = defModule({ name: 'word' })
let { defAPI } = wordModule

let type = values([
  'is_animal' as const,
  'is_fruit' as const,
  'is_transport' as const,
])

defAPI('GET', '/words', {
  name: 'getWords',
  inputParser: object({
    query: object({
      type,
    }),
  }),
  outputParser: object({
    words: array(string()),
  }),
  jwt: false,
  fn(input) {
    let words = filter(proxy.word, { [input.query.type]: true }).map(
      row => row.content,
    )
    return { words }
  },
})

defAPI('GET', '/words/check', {
  name: 'checkWord',
  inputParser: object({
    query: object({
      word: string(),
      type,
    }),
  }),
  outputParser: object({
    state: values(['correct', 'incorrect', 'default']),
  }),
  jwt: false,
  fn(input) {
    let value = find(proxy.word, { content: input.query.word })?.[
      input.query.type
    ]
    if (value == true) return { state: 'correct' }
    if (value == false) return { state: 'incorrect' }
    // e.g. null or undefined
    return { state: 'default' }
  },
})

wordModule.saveSDK()
