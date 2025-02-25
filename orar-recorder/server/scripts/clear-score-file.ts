import { db } from '../src/db'
import { proxy } from '../src/proxy'

let select = db
  .prepare<{ version: string }, number>(
    /* sql */ `
select action_sample_score.id
from action_sample_score
inner join action_sample on action_sample.id = action_sample_id
where action_sample.no_score is null
  and version = :version
`,
  )
  .pluck()

db.transaction(() => {
  let ids = select.all({ version: 'v4' })
  for (let id of ids) {
    let { score_max_file_id, score_min_file_id } = proxy.action_sample_score[id]
    delete proxy.action_sample_score[id]
    delete proxy.file[score_max_file_id]
    delete proxy.file[score_min_file_id]
  }
})()
