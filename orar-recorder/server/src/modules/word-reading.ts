import { array, id, int, number, object, string } from 'cast.ts'
import { defModule } from '../api'
import { db } from '../db'

export let wordReadingModule = defModule({ name: 'wordReading' })
let { defAPI } = wordReadingModule

let select_actions = db.prepare<
  void[],
  {
    id: number
    name: string
  }
>(/* sql */ `
select id, name from action
where name like '(Word reading)%'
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

wordReadingModule.saveSDK()
