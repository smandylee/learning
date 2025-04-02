import { filter, find, notNull } from 'better-sqlite3-proxy'
import {
  average,
  binArrayBy,
  standard_deviation,
  standard_score,
} from '@beenotung/tslib/array'
import { proxy } from './proxy'
import { writeFileSync } from 'fs'
import { db } from './db'
import {
  getFinalSamples,
  groupFinalSamples,
  select_action_for_analysis,
} from './final-video'

export function select_final_samples(input: { action_id: number }) {
  let { action_id } = input

  let action = proxy.action[action_id]
  if (!action) throw new Error(`action ${action_id} not found`)

  let samples = select_action_for_analysis.all({ action_id })
  let groups = groupFinalSamples(samples)
  samples = []
  groups.map(group => {
    let final_sample = getFinalSamples(group)
    if (!final_sample) {
      console.log('non-final group:', { action_id, rows: group })
      return
    }
    let demographic = proxy.sampler_demographic[final_sample.sampler_id] || null
    if (!demographic?.is_healthy_normal) {
      console.log('missing demographic:', {
        sampler_id: final_sample.sampler_id,
      })
      return
    }
    if (demographic.is_healthy_normal == 'non_stroke') {
      samples.push(final_sample)
    }
  })

  // skip aborted samples
  samples = samples.filter(sample => sample.file_id)

  return { action, samples }
}

export function analyze_action_z_score(input: {
  action_id: number
  version: string
}) {
  let { action_id } = input

  let { action, samples } = select_final_samples({ action_id })

  // let raw_scores = rows.map(row => row.score_max!).sort((a, b) => a - b)
  let raw_scores = samples
    .map(sample => {
      let row = find(proxy.action_sample_score, {
        action_sample_id: sample.action_sample_id,
        version: input.version,
      })
      if (!row) return null
      return row.score_max
    })
    .filter(score => score != null)
    .sort((a, b) => a - b)

  let z_scores = standard_score(raw_scores, 'sample')

  function to_csv(header: string, values: number[]) {
    return [header, ...values, ''].join('\n')
  }

  writeFileSync('raw-score.csv', to_csv('raw-score', raw_scores))
  writeFileSync('z-score.csv', to_csv('z-score', z_scores))

  // remove outliers
  let index_to_filter = z_scores
    .map((value, index) => ({ value, index }))
    .filter(({ value }) => value >= -3 && value <= 3)

  let raw_scores_filtered = index_to_filter.map(
    ({ index }) => raw_scores[index],
  )
  let mean = average(raw_scores_filtered)
  let sd = standard_deviation(raw_scores_filtered, 'sample', mean)
  let z_scores_filtered = standard_score(raw_scores_filtered, 'sample')

  db.transaction(() => {
    action.score_average = mean
    action.score_standard_deviation = sd
    filter(proxy.action_sample, { action_id }).forEach(row => {
      // let raw_score = row.score_max
      let raw_score = 0.5 // TODO update the query using action_sample_score
      if (raw_score == null) {
        return
      }
      row.z_score = (raw_score - mean) / sd
    })
  })()

  writeFileSync(
    'raw-score-filtered.csv',
    to_csv('raw-score-filtered', raw_scores_filtered),
  )
  console.log('saved to raw-score-filtered.csv')

  writeFileSync(
    'z-score-filtered.csv',
    to_csv('z-score-filtered', z_scores_filtered),
  )
  console.log('saved to z-score-filtered.csv')

  return { mean, sd }
}

// analyze_action_z_score({ action_id: 3 })
// analyze_action_z_score({ action_id: 4 })
// analyze_action_z_score({ action_id: 5 })
// analyze_action_z_score({ action_id: 6 })
// analyze_action_z_score({ action_id: 7 })
// analyze_action_z_score({ action_id: 2 })
// analyze_action_z_score({ action_id: 12 })

function run(action_name: string, version: string) {
  let action = find(proxy.action, { name: action_name })
  if (!action) throw new Error(`action ${action_name} not found`)

  let { mean, sd } = analyze_action_z_score({ action_id: action.id!, version })

  console.log({
    action_id: action.id,
    action_name: action.name,
    mean,
    sd,
    version,
  })
}

run('Open jaw wide', 'v5')
run('Lip retraction', 'v4')
run('Tongue Up', 't4')
run('Tongue Down', 't4')
run('Tongue Left', 't4')
run('Tongue Right', 't4')

// run('Frowning')
// run('Jaw left')
// run('Jaw right')
// run('Lip protrusion')
// run('Puff Cheek')
