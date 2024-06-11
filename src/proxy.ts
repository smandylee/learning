import { proxySchema } from 'better-sqlite3-proxy'
import { db } from './db'

export type Action = {
  id?: null | number
  name: string
  desc: string
  video_file: null | string
  cover_image: null | string
  order: null | number
}

export type Sample = {
  id?: null | number
  filename: string
  sampler: string
  action_id: number
  action?: Action
}

export type DBProxy = {
  action: Action[]
  sample: Sample[]
}

export let proxy = proxySchema<DBProxy>({
  db,
  tableFields: {
    action: [],
    sample: [
      /* foreign references */
      ['action', { field: 'action_id', table: 'action' }],
    ],
  },
})
