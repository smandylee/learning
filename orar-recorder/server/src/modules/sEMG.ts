import {
  array,
  d2,
  d3,
  dateString,
  float,
  id,
  object,
  string,
  timeString,
} from 'cast.ts'
import { defModule } from '../api'
import { extract_lines } from '@beenotung/tslib/string'
import { binArrayBy, partitionArrayBy } from '@beenotung/tslib/array'
import { proxy as sEMGProxy } from '../../sEMG-store/proxy'
import { proxy } from '../proxy'
import { find, seedRow } from 'better-sqlite3-proxy'
import { db as sEMG_DB } from '../../sEMG-store/db'
import { compress } from 'zstd.ts'
import { json_to_csv, to_csv } from '@beenotung/tslib/csv'
import { format_time_to_am_pm } from '../format'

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

for (let type of types) {
  seedRow(sEMGProxy.action, { type })
}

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

let select_uploaded = sEMG_DB.prepare<
  void[],
  {
    sampler_code: string
    session_date: string
    session_time: string
    action_type: string
    sample_id: number
  }
>(/* sql */ `
select
  sampler.code as sampler_code
, sample.session_date
, sample.session_time
, action.type as action_type
, sample.id as sample_id
from sample
inner join sampler on sampler.id = sample.sampler_id
inner join action on action.id = sample.action_id
`)
defAPI('GET', '/sEMG/uploaded', {
  name: 'getUploadedEMGSamples',
  inputParser: object({}),
  outputParser: object({
    subjects: array(
      object({
        sampler_code: string(),
        files: array(
          object({
            sample_id: id(),
            filename: string(),
            action_type: string(),
          }),
        ),
      }),
    ),
  }),
  jwt: false,
  fn(input) {
    let files = select_uploaded.all().map(row => {
      let { sampler_code, session_date, session_time } = row

      // e.g. "16" -> "016"
      sampler_code = String(d3(+sampler_code))

      // e.g. "2024-09-23" -> "23_9_2024"
      let parts = session_date.split('-')
      let y = +parts[0]
      let m = +parts[1]
      let d = +parts[2]
      session_date = `${d}_${m}_${y}`

      // e.g. "14:52:28" -> "2_52_28 pm"
      session_time = format_time_to_am_pm(session_time).replaceAll(':', '_')

      // e.g. "s029 27_9_2024 1_25_51 pm.txt"
      let filename = `s${sampler_code} ${session_date} ${session_time}.txt`

      return {
        sampler_code,
        filename,
        action_type: row.action_type,
        sample_id: row.sample_id,
      }
    })
    let subjects = binArrayBy(files, file => file.sampler_code)
    return {
      subjects: Array.from(subjects.entries(), ([sampler_code, files]) => ({
        sampler_code: sampler_code,
        files: files,
      })),
    }
  },
})

defAPI('POST', '/sEMG/upload', {
  name: 'uploadEMGSample',
  inputParser: object({
    body: object({
      action_type: string(),
      sampler_code: string(),
      sampler_name: string(),
      channel_set: string(),
      session_date: dateString(),
      session_time: timeString({ precision: 'second' }),
      start_time: float(),
      end_time: float(),
      rows: array(
        object({
          0 /* time */: float(),
          1 /* emg_a */: float(),
          2 /* emg_b */: float(),
          3 /* event */: string(),
        }),
      ),
    }),
  }),
  outputParser: object({
    sample_id: id(),
  }),
  jwt: true,
  transformInputForLog(input) {
    if (!input.body?.rows) return input
    let { rows, ...rest } = input.body
    return { ...rest, rows: rows.length }
  },
  async fn(input, jwt) {
    let action = find(sEMGProxy.action, {
      type: input.body.action_type,
    })
    if (!action) {
      throw new Error(`action not found, type: ${input.body.action_type}`)
    }
    let action_id = action.id!

    let sampler = find(proxy.sampler, {
      code: input.body.sampler_code,
    })
    if (!sampler) {
      throw new Error(
        `subject not found, sampler_code: ${input.body.sampler_code}`,
      )
    }
    let sampler_id = sampler.id!

    // let demographic = proxy.sampler_demographic[sampler_id]
    // if (demographic.name_zh != input.body.sampler_name) {
    //   throw new Error(
    //     `subject name mismatch, expected: ${demographic.name_zh}, got: ${input.body.sampler_name}`,
    //   )
    // }

    let csv = to_csv(json_to_csv(input.body.rows))

    let compressed = await compress({
      input: csv,
    })

    let sample_id = sEMG_DB.transaction(() => {
      sEMGProxy.sampler[sampler_id] ||= {
        id: sampler_id,
        code: input.body.sampler_code,
        name: input.body.sampler_name,
      }

      let sample_id = sEMGProxy.sample.push({
        sampler_id,
        action_id,
        channel_set: input.body.channel_set,
        session_date: input.body.session_date,
        session_time: input.body.session_time,
        start_time: input.body.start_time,
        end_time: input.body.end_time,
      })

      sEMGProxy.sample_row[sample_id] = {
        rows: compressed,
      }

      return sample_id
    })()

    return { sample_id }
  },
})

defAPI('PATCH', '/sEMG/sample/:sample_id/action_type/:action_type', {
  name: 'updateEMGSampleActionType',
  inputParser: object({
    params: object({
      sample_id: id(),
      action_type: string(),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let { sample_id, action_type } = input.params
    let sample = sEMGProxy.sample[sample_id]
    if (!sample) {
      throw new Error(`sample not found, id: ${sample_id}`)
    }
    let action = find(sEMGProxy.action, { type: action_type })
    if (!action) {
      throw new Error(`action not found, type: ${action_type}`)
    }
    sample.action_id = action.id!
    return {}
  },
})

let delete_sample_row_by_sampler = sEMG_DB.prepare<{
  sampler_id: number
}>(/* sql */ `
delete from sample_row where id in (
  select id from sample
  where sampler_id = :sampler_id
)
`)

let delete_sample_by_sampler = sEMG_DB.prepare<{
  sampler_id: number
}>(/* sql */ `
delete from sample where sampler_id = :sampler_id
`)

defAPI('DELETE', '/sEMG/:sampler_code', {
  name: 'deleteEMGSample',
  inputParser: object({
    params: object({
      sampler_code: string(),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler_code = input.params.sampler_code
    let sampler = find(proxy.sampler, {
      code: sampler_code,
    })
    if (!sampler) {
      throw new Error(`subject not found, sampler_code: ${sampler_code}`)
    }

    sEMG_DB.transaction(() => {
      delete_sample_row_by_sampler.run({ sampler_id: sampler.id! })
      delete_sample_by_sampler.run({ sampler_id: sampler.id! })
    })()

    return {}
  },
})

sEMGModule.saveSDK()
