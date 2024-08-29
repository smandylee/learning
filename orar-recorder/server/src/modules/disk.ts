import { array, boolean, id, int, object, string } from 'cast.ts'
import { defModule } from '../api'
import { find } from 'better-sqlite3-proxy'
import { proxy } from '../proxy'
import { execSync } from 'child_process'
import { db } from '../db'

export let diskModule = defModule({ name: 'disk' })
let { defAPI } = diskModule

let select_action = db.prepare(/* sql */ `
select
  action.id
, action.name
, sum(ifnull(compressed_size, size)) as total_size
, count(action_sample.id) as count
from file
inner join action_sample on action_sample.file_id = file.id
inner join action on action.id = action_sample.action_id
where action."order" <> -1
  and sampler_id >= 10
group by action.id
order by action."order" asc
`)

let select_sampler = db.prepare(/* sql */ `
select
  sampler.id
, sampler.code
, sampler.name
, sum(ifnull(compressed_size, size)) as total_size
, count(sampler.id) as count
from file
inner join action_sample on action_sample.file_id = file.id
inner join sampler on sampler.id = action_sample.sampler_id
where sampler_id >= 10
group by sampler.id
order by sampler.id asc
`)

defAPI('GET', '/disk', {
  name: 'getDiskSpace',
  inputParser: object({}),
  outputParser: object({
    system: object({
      size: string(),
      used: string(),
      available: string(),
    }),
    actions: array(
      object({
        id: id(),
        name: string(),
        total_size: int(),
        count: int(),
      }),
    ),
    samplers: array(
      object({
        id: id(),
        code: string(),
        name: string(),
        total_size: int(),
        count: int(),
      }),
    ),
  }),
  jwt: true,
  fn(input, jwt) {
    let parts = execSync('df -h .')
      .toString()
      .trim()
      .split('\n')[1]
      .split(' ')
      .filter(s => s.length > 0)
    let size = parts[1]
    let used = parts[2]
    let available = parts[3]
    let actions = select_action.all()
    let samplers = jwt.is_admin ? select_sampler.all() : []
    return {
      system: {
        size,
        used,
        available,
      },
      actions,
      samplers,
    }
  },
})

diskModule.saveSDK()
