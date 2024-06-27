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

export type Device = {
  id?: null | number
  user_agent: string
}

export type Error = {
  id?: null | number
  device_id: number
  device?: Device
  error: string
  message: string
  name: string
  stack: string
}

export type DBProxy = {
  action: Action[]
  sample: Sample[]
  device: Device[]
  error: Error[]
}

export let proxy = proxySchema<DBProxy>({
  db,
  tableFields: {
    action: [],
    sample: [
      /* foreign references */
      ['action', { field: 'action_id', table: 'action' }],
    ],
    device: [],
    error: [
      /* foreign references */
      ['device', { field: 'device_id', table: 'device' }],
    ],
  },
})
