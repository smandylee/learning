import { array, id, object, string } from 'cast.ts'
import { defModule } from '../api'
import { proxy } from '../proxy'
import { db } from '../db'
import { HttpError } from '../http.error'
import { find } from 'better-sqlite3-proxy'

export let actionModule = defModule({ name: 'action' })
let { defAPI } = actionModule

let select_video = db.prepare(/* sql */ `
select id, name, desc, video_file, cover_image
from action
order by "order" asc
`)

defAPI('GET', '/actions', {
  name: 'getActions',
  inputParser: object({}),
  outputParser: object({
    actions: array(
      object({
        id: id(),
        name: string(),
        desc: string(),
        video_file: string(),
        cover_image: string(),
      }),
    ),
  }),
  jwt: false,
  fn(input) {
    let actions = select_video.all()
    return { actions }
  },
})

let select_done_action_id = db
  .prepare<{ sampler: string }, number>(
    /* sql */ `
select
  distinct action_id
from action_sample
inner join sampler on sampler.id = action_sample.sampler_id
where sampler.name = :sampler
`,
  )
  .pluck()

defAPI('GET', '/actions/:action_id/name', {
  name: 'getActionName',
  inputParser: object({ params: object({ action_id: id() }) }),
  outputParser: object({ action_name: string() }),
  jwt: false,
  fn(input) {
    let action = proxy.action[input.params.action_id]
    if (!action) throw new HttpError(404, 'action not found')

    return { action_name: action.name }
  },
})

defAPI('GET', '/actions/completed', {
  name: 'getCompletedActionIds',
  inputParser: object({
    query: object({
      sampler: string(),
    }),
  }),
  outputParser: object({
    done_action_ids: array(id()),
  }),
  jwt: false,
  fn(input) {
    let done_action_ids = select_done_action_id.all({
      sampler: input.query.sampler,
    })
    return { done_action_ids }
  },
})

defAPI('POST', '/actions/sample', {
  name: 'submitActionSample',
  inputParser: object({
    body: object({
      device_id: id(),
      file_id: id(),
      sampler: string(),
      action_id: id(),
    }),
  }),
  jwt: false,
  fn(input) {
    // TODO check the sampler before starting to make the recording
    let sampler = find(proxy.sampler, { name: input.body.sampler })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    proxy.action_sample.push({
      device_id: input.body.device_id,
      file_id: input.body.file_id,
      sampler_id: sampler.id!,
      action_id: input.body.action_id,
    })
    return {}
  },
})

actionModule.saveSDK()
