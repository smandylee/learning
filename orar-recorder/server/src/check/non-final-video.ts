import { to_csv } from '@beenotung/tslib/csv'
import { db } from '../db'
import { writeFileSync } from 'fs'

let select_video = db.prepare<
  void[],
  {
    action_id: number
    sampler_id: number
    file_ids: string
    mark_final_times: string
    action_name: string
    sampler_code: string
  }
>(/* sql */ `
select
  action_id
, sampler_id
, json_group_array(action_sample.file_id) as file_ids
, json_group_array(action_sample.mark_final_time) as mark_final_times
, action.name as action_name
, sampler.code as sampler_code
from action_sample
inner join action on action_sample.action_id = action.id
inner join sampler on action_sample.sampler_id = sampler.id
where action_sample.sampler_id > 9
group by action_id, sampler_id
having count(action_sample.file_id) > 1
   and sum(case when action_sample.mark_final_time is not null then 1 else 0 end) != 1
order by sampler.code asc
       , action.id asc
`)

function checkFinalVideo() {
  let rows = select_video.all().map(row => {
    let file_ids = JSON.parse(row.file_ids) as number[]
    let mark_final_times = JSON.parse(row.mark_final_times) as number[]
    return {
      ...row,
      file_ids,
      mark_final_times,
    }
  })
  let csv: string[][] = [['sampler_code', 'action_name', 'entries']]
  for (let row of rows) {
    csv.push([
      `${row.sampler_code}`,
      `${row.action_name}`,
      `${row.file_ids.length}`,
    ])
  }
  let text = to_csv(csv)
  writeFileSync('res/non-final-video.csv', text)
  console.log('saved to res/non-final-video.csv')
  console.log('total', rows.length, 'rows')
}

checkFinalVideo()
