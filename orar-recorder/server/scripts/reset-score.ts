import { filter } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { db } from '../src/db'

let recorder_action_ids = [3, 4, 5, 6, 7, 2, 12]

db.transaction(() => {
  recorder_action_ids.forEach(action_id => {
    console.log('resetting score:', { action_id })
    filter(proxy.action_sample, { action_id }).forEach(sample => {
      sample.no_score = null
      filter(proxy.action_sample_score, {
        action_sample_id: sample.id!,
      }).forEach(score => {
        let { score_max_file_id, score_min_file_id } = score
        delete proxy.action_sample_score[score.id!]
        delete proxy.file[score_max_file_id]
        delete proxy.file[score_min_file_id]
      })
    })
  })
})()
