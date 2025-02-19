import { filter, notNull } from 'better-sqlite3-proxy'
import { ActionSample, proxy } from '../src/proxy'
import { db } from '../src/db'
import { getFinalSamples, groupFinalSamples } from '../src/final-video'

// let recorder_action_ids = [3, 4, 5, 6, 7, 2, 12]
// let recorder_action_ids = [3]
let recorder_action_ids: number[] = []

function reset_by_action_ids() {
  recorder_action_ids.forEach(action_id => {
    console.log('resetting score:', { action_id })
    let samples = filter(proxy.action_sample, { action_id })
    samples.forEach(sample => {
      reset_sample(sample)
    })
  })
}

db.transaction(reset_by_action_ids)()

function reset_sample(sample: ActionSample) {
  // delete score
  let scores = filter(proxy.action_sample_score, {
    action_sample_id: sample.id!,
  })
  for (let score of scores) {
    let { score_max_file_id, score_min_file_id } = score
    delete proxy.action_sample_score[score.id!]
    delete proxy.file[score_max_file_id]
    delete proxy.file[score_min_file_id]
  }

  // reset sample
  sample.no_score = null
  sample.frames = null
}

function discard_subjects_not_included_in_main_study() {
  let samples = filter(proxy.action_sample, { no_score: notNull })
  for (let sample of samples) {
    let demographic = proxy.sampler_demographic[sample.sampler_id!]
    if (demographic?.inclusion_in_main_study == 'yes') continue
    console.log('reset sample:', peekSample(sample))
    reset_sample(sample)
  }
}

function discard_non_final_samples() {
  let samples = filter(proxy.action_sample, { no_score: notNull })
  let groups = groupFinalSamples(samples)
  for (let rows of groups) {
    let final = getFinalSamples(rows)
    for (let row of rows) {
      if (row == final) continue
      console.log('reset sample:', {
        final: peekSample(final),
        row: peekSample(row),
      })
      reset_sample(row)
    }
  }
}

function peekSample(sample: ActionSample | null) {
  if (!sample) return null
  return {
    id: sample.id,
    sampler_id: sample.sampler_id,
    action_id: sample.action_id,
    mark_final_time: sample.mark_final_time,
    file_id: sample.file_id,
  }
}

// db.transaction(discard_subjects_not_included_in_main_study)()
// db.transaction(discard_non_final_samples)()
