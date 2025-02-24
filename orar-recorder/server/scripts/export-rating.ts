import { mkdirSync } from 'fs'
import { select_action_snapshots } from '../src/modules/action'
import { proxy } from '../src/proxy'
import { saveFile } from '../src/fs'

mkdirSync('res/rating', { recursive: true })

let demographics = proxy.sampler_demographic
  .filter(row => row.inclusion_in_main_study == 'yes')
  .map(row => ({
    id: row.id,
    date_of_birth: row.date_of_birth,
    gender: row.gender,
  }))

saveFile('res/demographics.json', JSON.stringify(demographics, null, 2))

let actions = [
  { action_id: 2, version: 'v1' },
  { action_id: 3, version: 'v2' },
  { action_id: 3, version: 'v3' },
  { action_id: 4, version: 'v1' },
  { action_id: 4, version: 'v2' },
  { action_id: 5, version: 'v1' },
  { action_id: 5, version: 'v2' },
  { action_id: 6, version: 'v1' },
  { action_id: 7, version: 'v1' },
  { action_id: 7, version: 'v2' },
  { action_id: 12, version: 'v1' },
  { action_id: 12, version: 'v2' },
]

let checkers = ['round_1', 'round_2']

for (let checker of checkers) {
  for (let { action_id, version } of actions) {
    let action_name = proxy.action[action_id].name
    let scores = select_action_snapshots.all({
      action_id,
      version,
      checker,
    })
    let data = scores.map(score => ({
      action_id,
      action_name,
      version,
      sampler_code: score.sampler_code,
      score: score.score,
      checker,
      action_score_accuracy: score.action_score_accuracy,
    }))
    saveFile(
      `res/rating/${action_id}_${action_name}_${version}_${checker}.json`,
      JSON.stringify(data, null, 2),
    )
  }
}
