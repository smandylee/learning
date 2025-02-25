import { db } from '../src/db'
import { clear_no_score_file } from './clear-score-file'

let reset_no_score = db.prepare<{ version: string }, void>(/* sql */ `
update action_sample
set no_score = null where id in (
  select distinct action_sample_id
  from action_sample_score
  inner join action_sample on action_sample.id = action_sample_id
  where action_sample_score.fps < 30
  and version = :version
)
`)

db.transaction(() => {
  let version = 'v4'
  let changes = reset_no_score.run({ version }).changes
  clear_no_score_file({ version })
  console.log(`reset ${changes} samples`)
})()
