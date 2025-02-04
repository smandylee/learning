import { array, id, int, number, object, string } from 'cast.ts'
import { defModule } from '../api'
import { db } from '../db'
import { filter } from 'better-sqlite3-proxy'
import { proxy } from '../proxy'

export let wordReadingModule = defModule({ name: 'wordReading' })
let { defAPI } = wordReadingModule

let select_actions = db.prepare<
  void[],
  {
    id: number
    name: string
    done: number
    total: number
  }
>(/* sql */ `
    select
    action.id
  , action.name
  , 0 as done
  , count(action_sample.id) as total
  from action
  left join action_sample on action_sample.action_id = action.id
  where name like '(Word reading)%'
  group by action.id
  order by \`order\` asc
`)

defAPI('GET', '/word-reading/actions', {
  name: 'getWordReadingActions',
  inputParser: object({}),
  outputParser: object({
    actions: array(
      object({
        id: id(),
        name: string(),
        done: int(),
        total: int(),
      }),
    ),
  }),
  jwt: false,
  fn(input) {
    let actions = select_actions.all()
    for (let action of actions) {
      action.name = action.name.replace('(Word reading)', '').trim()
    }
    return {
      actions,
    }
  },
})

defAPI('GET', '/word-reading/actions/:action_id', {
  name: 'getWordReadingSamples',
  inputParser: object({
    params: object({ action_id: id() }),
  }),
  outputParser: object({
    samples: array(
      object({
        id: id(),
        sampler_code: string(),
        filename: string(),
      }),
    ),
  }),
  jwt: false,
  fn(input) {
    let samples = filter(proxy.action_sample, {
      action_id: input.params.action_id,
    })
    return {
      samples: samples.map(sample => ({
        id: sample.id!,
        sampler_code: sample.sampler!.code,
        filename: sample.file!.filename,
      })),
    }
  },
})

wordReadingModule.saveSDK()
