import {
  array,
  float,
  id,
  int,
  nullable,
  object,
  string,
  values,
} from 'cast.ts'
import { defModule } from '../api'
import { db } from '../db'
import {
  getFinalSamples,
  groupFinalSamples,
  select_action_for_analysis,
} from '../final-video'
import { proxy } from '../proxy'
import { find, pick, seedRow } from 'better-sqlite3-proxy'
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
        action_start_time: nullable(float()),
        action_end_time: nullable(float()),
        segments: array(
          object({
            // in seconds
            start_time: float(),
            end_time: float(),
            status: nullable(
              values(['accurate' as const, 'inaccurate' as const]),
            ),
          }),
        ),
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
      let segments = sample
        ? pick(proxy.ddk_segment, ['start_time', 'end_time', 'status'], {
            ddk_sample_score_id: sample.id!,
          })
        : []
      samples.push({
        action_sample_id: row!.action_sample_id,
        sampler_code: sampler.code,
        is_healthy_normal: demographic!.is_healthy_normal || null,
        total_times: sample?.total_times || null,
        correct_times: sample?.correct_times || null,
        url: await getVideoPath(file),
        checker: sample?.checker || null,
        action_start_time: sample?.action_start_time || null,
        action_end_time: sample?.action_end_time || null,
        segments,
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
      action_start_time: nullable(float()),
      action_end_time: nullable(float()),
      segments: array(
        object({
          // in seconds
          start_time: float(),
          end_time: float(),
          status: nullable(
            values(['accurate' as const, 'inaccurate' as const]),
          ),
        }),
      ),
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
    db.transaction(() => {
      let ddk_sample_score_id = seedRow(
        proxy.ddk_sample_score,
        { action_sample_id: input.body.action_sample_id },
        {
          total_times: input.body.total_times,
          correct_times: input.body.correct_times,
          checker: input.body.checker,
          action_start_time: input.body.action_start_time,
          action_end_time: input.body.action_end_time,
        },
      )

      // insert/update/delete segments
      let db_segments = pick(
        proxy.ddk_segment,
        ['id', 'start_time', 'end_time', 'status'],
        { ddk_sample_score_id },
      )
      for (let segment of input.body.segments) {
        let row = db_segments.find(
          row =>
            row.start_time == segment.start_time &&
            row.end_time == segment.end_time,
        )
        // update existing segment row
        if (row) {
          if (row.status != segment.status) {
            proxy.ddk_segment[row.id!].status = segment.status
          }
          let index = db_segments.indexOf(row)
          db_segments.splice(index, 1)
        }
        // insert new segment row
        if (!row) {
          proxy.ddk_segment.push({
            ddk_sample_score_id,
            start_time: segment.start_time,
            end_time: segment.end_time,
            status: segment.status,
          })
        }
      }
      // delete extra segment rows
      for (let row of db_segments) {
        delete proxy.ddk_segment[row.id!]
      }
    })()
    return {}
  },
})

ddkModule.saveSDK()
