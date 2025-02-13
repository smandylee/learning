import { filter, notNull } from 'better-sqlite3-proxy'
import {
  average,
  binArrayBy,
  standard_deviation,
  standard_score,
} from '@beenotung/tslib/array'
import { proxy } from './proxy'
import { writeFileSync } from 'fs'

export function select_final_samples(input: { action_id: number }) {
  let { action_id } = input

  let action = proxy.action[action_id]
  if (!action) throw new Error(`action ${action_id} not found`)

  let rows = filter(proxy.action_sample, {
    action_id,
    score_max: notNull,
  }).filter(row => {
    let demographic = proxy.sampler_demographic[row.sampler_id]
    if (!demographic) return false
    if (demographic.inclusion_in_main_study == 'no') return false
    if (demographic.is_healthy_normal == 'stroke') return false
    return true
  })

  // skip non-final samples
  rows = Array.from(
    binArrayBy(rows, row => row.sampler_id).values(),
    samples => {
      if (samples.length === 1) {
        // only one sample
        return samples[0]
      }

      let row = samples.find(row => row.mark_final_time)
      if (!row) {
        // not marked as final
        throw new Error('not marked as final')
      }

      return row
    },
  )

  return { action, rows }
}

export function analyze_action_z_score(input: { action_id: number }) {
  let { action_id } = input

  let { action, rows } = select_final_samples({ action_id })

  let raw_scores = rows.map(row => row.score_max!).sort((a, b) => a - b)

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

  action.score_average = mean
  action.score_standard_deviation = sd

  writeFileSync(
    'raw-score-filtered.csv',
    to_csv('raw-score-filtered', raw_scores_filtered),
  )
  writeFileSync(
    'z-score-filtered.csv',
    to_csv('z-score-filtered', z_scores_filtered),
  )

  return { mean, sd }
}

analyze_action_z_score({ action_id: 3 })
