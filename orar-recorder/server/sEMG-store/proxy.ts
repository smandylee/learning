import { proxySchema } from 'better-sqlite3-proxy'
import { db } from './db'

export type Action = {
  id?: null | number
  type: string
}

export type Sampler = {
  id?: null | number
  code: string
  name: string
}

export type Sample = {
  id?: null | number
  sampler_id: number
  sampler?: Sampler
  action_id: number
  action?: Action
  channel_set: string
  session_date: string
  session_time: string
  start_time: number
  end_time: number
}

export type SampleRow = {
  id?: null | number
  sample?: Sample
  rows: Buffer
}

export type DBProxy = {
  action: Action[]
  sampler: Sampler[]
  sample: Sample[]
  sample_row: SampleRow[]
}

export let proxy = proxySchema<DBProxy>({
  db,
  tableFields: {
    action: [],
    sampler: [],
    sample: [
      /* foreign references */
      ['sampler', { field: 'sampler_id', table: 'sampler' }],
      ['action', { field: 'action_id', table: 'action' }],
    ],
    sample_row: [
      /* foreign references */
      ['sample', { field: 'id', table: 'sample' }],
    ],
  },
})
