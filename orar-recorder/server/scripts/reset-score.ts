import { del, filter, notNull } from 'better-sqlite3-proxy'
import { ActionSample, proxy } from '../src/proxy'
import { db } from '../src/db'
import { getFinalSamples, groupFinalSamples } from '../src/final-video'
import { deleteSnapshot } from '../src/snapshot'

const AllVersion = null

let action_scores = [
  /* facial actions */
  /*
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
  */

  /* v4 with inner eye distance */
  /*
  { action_id: 2, version: 'v4' },
  { action_id: 3, version: 'v4' },
  { action_id: 4, version: 'v4' },
  { action_id: 5, version: 'v4' },
  { action_id: 6, version: 'v4' },
  { action_id: 7, version: 'v4' },
  { action_id: 12, version: 'v4' },
  */

  /* jaw left/right */
  /*
  { action_id: 4, version: 'v5' },
  { action_id: 5, version: 'v5' },
  */

  /* tongue */
  { action_id: 10, version: 't1' },
  { action_id: 10, version: 't2' },
  { action_id: 11, version: 't1' },
  { action_id: 8, version: 't2' },
  { action_id: 9, version: 't2' },
  { action_id: 6, version: 't2' },
  { action_id: 5, version: 't1' },
  { action_id: 6, version: 't1' },
  { action_id: 7, version: 't1' },
  { action_id: 8, version: 't1' },
  { action_id: 9, version: 't1' },
  { action_id: 10, version: 't1' },
  { action_id: 11, version: 't1' },
  { action_id: 12, version: 't1' },
  { action_id: 13, version: 't1' },
  { action_id: 14, version: 't1' },
]

function reset_by_action_ids() {
  for (let { action_id, version } of action_scores) {
    console.log('resetting score:', { action_id, version })
    let samples = filter(proxy.action_sample, { action_id })
    samples.forEach(sample => {
      reset_score({ sample, version })
    })
  }
}

// db.transaction(reset_by_action_ids)()

/* video flipped */
let sampler_ids = [
  /* tongue left */
  115, 80, 119, 134, 133, 108, 74, 86, 180,

  /* tongue right */
  68, 119, 80, 115, 86, 108, 134, 74, 133, 180, 30,
]

let delete_by_sampler_id = db.prepare<{ sampler_id: number }>(/* sql */ `
delete from action_sample_score
where action_sample_id in (
  select id from action_sample where sampler_id = :sampler_id
)
  and version like 't%'
`)

function reset_by_sampler_ids() {
  for (let sampler_id of sampler_ids) {
    delete_by_sampler_id.run({ sampler_id })
  }
}

// db.transaction(reset_by_sampler_ids)()

function reset_score(args: {
  sample: ActionSample
  version: string | typeof AllVersion
}) {
  let { sample, version } = args

  // delete score
  let scores = filter(
    proxy.action_sample_score,
    version == AllVersion
      ? { action_sample_id: sample.id! }
      : { action_sample_id: sample.id!, version },
  )

  for (let score of scores) {
    let { score_max_file_id, score_min_file_id } = score
    del(proxy.action_sample_score_check, {
      action_sample_score_id: score.id!,
    })
    delete proxy.action_sample_score[score.id!]
    deleteSnapshot(score_max_file_id)
    deleteSnapshot(score_min_file_id)
  }
}

function discard_subjects_not_included_in_main_study() {
  let samples = proxy.action_sample
  for (let sample of samples) {
    let demographic = proxy.sampler_demographic[sample.sampler_id!]
    if (demographic?.inclusion_in_main_study == 'yes') continue
    console.log('reset sample:', peekSample(sample))
    reset_score({ sample, version: AllVersion })
  }
}

function discard_non_final_samples() {
  let samples = proxy.action_sample
  let groups = groupFinalSamples(samples)
  for (let rows of groups) {
    let final = getFinalSamples(rows)
    for (let row of rows) {
      if (row == final) continue
      console.log('reset sample:', {
        final: peekSample(final),
        row: peekSample(row),
      })
      reset_score({ sample: row, version: AllVersion })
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
