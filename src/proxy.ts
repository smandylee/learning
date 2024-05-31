import { proxySchema } from 'better-sqlite3-proxy'
import { db } from './db'

export type File = {
  id?: null | number
  filename: string
  sampler: string
}

export type DBProxy = {
  file: File[]
}

export let proxy = proxySchema<DBProxy>({
  db,
  tableFields: {
    file: [],
  },
})
