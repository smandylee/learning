import { array, id, int, object, string } from 'cast.ts'
import { defModule } from '../api'
import { execSync } from 'child_process'
import { db } from '../db'
import { uploadDir } from '../uploads'

export let diskModule = defModule({ name: 'disk' })
let { defAPI } = diskModule

let select_overview = db.prepare<
  void[],
  {
    total_size: number
    count: number
  }
>(/* sql */ `
select
  ifnull(sum(ifnull(compressed_size,size)),0) as total_size
, count(sampler.id) as count
from file
inner join action_sample on action_sample.file_id = file.id
inner join sampler on sampler.id = action_sample.sampler_id
where sampler_id >= 10
`)

let select_action = db.prepare<
  void[],
  {
    id: number
    name: string
    total_size: number
    count: number
  }
>(/* sql */ `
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

let select_sampler = db.prepare<
  void[],
  {
    id: number
    code: string
    name: string
    total_size: number
    count: number
  }
>(/* sql */ `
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
    overview: object({
      total_size: int(),
      count: int(),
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
    let parts = execSync(`df -h ${uploadDir}`)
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
    let overview = select_overview.get()!
    return {
      system: {
        size,
        used,
        available,
      },
      overview,
      actions,
      samplers,
    }
  },
})

diskModule.saveSDK()
