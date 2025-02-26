import { db } from '../src/db'
import { proxy } from '../src/proxy'
import { deleteSnapshot } from '../src/snapshot'

export let select_no_score_sample_id = db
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

export function clear_no_score_file(args: { version: string }) {
  let { version } = args
  let ids = select_no_score_sample_id.all({ version })
  for (let id of ids) {
    let { score_max_file_id, score_min_file_id } = proxy.action_sample_score[id]
    delete proxy.action_sample_score[id]
    deleteSnapshot(score_max_file_id)
    deleteSnapshot(score_min_file_id)
  }
}

db.transaction(() => {
  clear_no_score_file({ version: 'v4' })
})()
