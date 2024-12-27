import { SeedData } from './common'
import { db } from '../src/db'
import { exportVideos, save_json } from './common'

let seedData: SeedData = {
  videos: [],
}

let select_action = db.prepare<void[], { id: number; name: string }>(/* sql */ `
select id, name
from action
where name like '(Word reading) %'
order by id asc
`)

let rows = select_action.all()
if (rows.length !== 50) {
  throw new Error(`expect 50 actions, got ${rows.length}`)
}

rows = rows.slice(25, 50)
for (let row of rows) {
  seedData.videos.push(...exportVideos({ action_id: row.id! }))
}

let file = './res/word-reading.json'
save_json(seedData, file)
