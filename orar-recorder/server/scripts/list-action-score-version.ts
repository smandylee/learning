import { db } from '../src/db'
import { saveFile } from '../src/fs'

let select = db.prepare(/* sql */ `
select
  action_id
-- , action.name
, version
-- , count(*) as score_count
from action_sample_score
inner join action_sample on action_sample.id = action_sample_id
inner join action on action.id = action_id
group by action_id, version
`)

let rows = select.all()

saveFile('res/action-score-version.json', JSON.stringify(rows))
