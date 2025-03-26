import { array, id, int, nullable, object, string } from 'cast.ts'
import { defModule } from '../api'
import { db } from '../db'
import {
  getFinalSamples,
  groupFinalSamples,
  select_action_for_analysis,
} from '../final-video'
import { proxy } from '../proxy'
import { find, seedRow } from 'better-sqlite3-proxy'
import { getVideoPath } from '../sample'
import { startTimer } from '@beenotung/tslib/timer'
import { HttpError } from '../http.error'

export let ddkModule = defModule({ name: 'ddk' })
let { defAPI } = ddkModule

let select_action = db.prepare<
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
, min(count(total_times),count(correct_times)) as done
, count(action_sample.id) as total
from action
left join action_sample on action_sample.action_id = action.id
left join ddk_sample_score on ddk_sample_score.action_sample_id = action_sample.id
where name like 'DDK %'
group by action.id
order by "order" asc
`)

defAPI('GET', '/ddk/actions', {
  name: 'getDDKActionList',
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
  jwt: true,
  role: 'admin',
  fn() {
    let actions = select_action.all()
    return { actions }
  },
})

let select_sample = db.prepare<
  { action_id: number },
  {
    sampler_code: string
    total_times: number
    correct_times: number
    filename: string
  }
>(/* sql */ `
select
  sampler.code as sampler_code
, ddk_sample_score.total_times
, ddk_sample_score.correct_times
, file.filename
from action_sample
inner join sampler on sampler.id = sampler_id
left join ddk_sample_score on ddk_sample_score.action_sample_id = action_sample.id
left join file on file.id = action_sample.file_id
where action_id = :action_id
`)

defAPI('GET', '/ddk/samples', {
  name: 'getDDKSampleList',
  inputParser: object({
    query: object({
      action_id: id(),
    }),
  }),
  outputParser: object({
    samples: array(
      object({
        action_sample_id: id(),
        sampler_code: string(),
        is_healthy_normal: nullable(string()),
        total_times: nullable(int()),
        correct_times: nullable(int()),
        url: string(),
        checker: nullable(string()),
      }),
    ),
  }),
  jwt: true,
  role: 'admin',
  async fn(input) {
    let rows = select_action_for_analysis.all({
      action_id: input.query.action_id,
    })
    let groups = groupFinalSamples(rows)
    let samples = []
    let timer = startTimer('getDDKSampleList')
    timer.setEstimateProgress(groups.length)
    for (let rows of groups) {
      timer.tick()
      let row = getFinalSamples(rows)
      if (!row) continue
      if (!row.file_id) continue
      let sample = find(proxy.ddk_sample_score, {
        action_sample_id: row!.action_sample_id,
      })
      let sampler = proxy.sampler[row!.sampler_id]
      let demographic = proxy.sampler_demographic[row!.sampler_id]
      let file = proxy.file[row.file_id]
      samples.push({
        action_sample_id: row!.action_sample_id,
        sampler_code: sampler.code,
        is_healthy_normal: demographic!.is_healthy_normal || null,
        total_times: sample?.total_times || null,
        correct_times: sample?.correct_times || null,
        url: await getVideoPath(file),
        checker: sample?.checker || null,
      })
    }
    timer.end()
    return { samples }
  },
})

defAPI('POST', '/ddk/sample', {
  name: 'saveDDKSample',
  inputParser: object({
    body: object({
      action_sample_id: id(),
      total_times: nullable(int()),
      correct_times: nullable(int()),
      checker: string({ nonEmpty: true }),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  role: 'admin',
  async fn(input) {
    let checker = input.body.checker
    let is_checker_valid =
      checker.startsWith('ST ') ||
      checker.startsWith('RA ') ||
      checker.startsWith('SA ') ||
      checker.startsWith('IT ')
    if (!is_checker_valid) {
      throw new HttpError(
        400,
        `invalid checker, expect prefix "ST ", "RA ", "SA ", or "IT "`,
      )
    }
    seedRow(
      proxy.ddk_sample_score,
      { action_sample_id: input.body.action_sample_id },
      {
        total_times: input.body.total_times,
        correct_times: input.body.correct_times,
        checker: input.body.checker,
      },
    )
    return {}
  },
})

ddkModule.saveSDK()
