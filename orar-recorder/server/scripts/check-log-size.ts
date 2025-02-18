import { pick } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { binArrayBy } from '@beenotung/tslib'

let rows = pick(proxy.log, ['method', 'url', 'input', 'output']).map(row => ({
  method: row.method,
  url: row.url,
  input: row.input.length,
  output: row.output.length,
  total: row.input.length + row.output.length,
}))

let bins = Array.from(
  binArrayBy(rows, row => row.method + ' ' + row.url),
  ([key, rows]) => ({
    key,
    input: rows.reduce((a, b) => a + b.input, 0),
    output: rows.reduce((a, b) => a + b.output, 0),
    total: rows.reduce((a, b) => a + b.total, 0),
  }),
)

bins.sort((a, b) => b.total - a.total)
console.log(bins.slice(0, 10))

let total = bins.reduce((a, b) => a + b.total, 0)
console.log({ total })
