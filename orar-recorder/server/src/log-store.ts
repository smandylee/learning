import { newDB } from 'better-sqlite3-schema'
import { proxy } from './proxy'
import { db } from './db'
import { startTimer, Timer } from '@beenotung/tslib/timer'

let logDB = newDB({
  path: 'log.sqlite3',
  migrate: {
    migrations: [
      /* sql */
      `
-- Up
create table log (
  id integer primary key
, input json not null
, output json not null
);
-- Down
`,
    ],
  },
})

let count_log = db
  .prepare<void[], number>(
    /* sql */ `
select count(*)
from log
where input <> '' and output <> ''
`,
  )
  .pluck()

let select_log = db.prepare<
  void[],
  {
    id: number
    input: string
    output: string
  }
>(/* sql */ `
select id, input, output
from log
where input <> '' and output <> ''
limit 1000
`)

let clear_log = db.prepare<{ id: number }>(/* sql */ `
update log
set input = '', output = ''
where id = :id
`)

let insert_log = logDB.prepare<{
  id: number
  input: string
  output: string
}>(/* sql */ `
insert or replace into log (id, input, output) values (:id, :input, :output)
`)

let runBatch = (timer: Timer) => {
  let rows = select_log.all()
  for (let row of rows) {
    insert_log.run(row)
    clear_log.run(row)
    timer.tick()
  }
  return rows.length
}
runBatch = db.transaction(runBatch)
runBatch = logDB.transaction(runBatch)

export async function migrateLog() {
  let n = count_log.get()!
  let timer = startTimer('migrate log')
  timer.setEstimateProgress(n)

  for (;;) {
    await Promise.resolve()
    let updated = runBatch(timer)
    if (updated === 0) {
      break
    }
  }

  timer.end()
  db.exec('vacuum')
}

if (process.argv[1] == __filename) {
  migrateLog()
}
