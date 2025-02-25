// check the score rating with regard to the accuracy rating
import { db } from '../src/db'
import { average, binArrayBy, standard_deviation } from '@beenotung/tslib/array'
import * as anova from 'ml-anova'
import { saveFile } from '../src/fs'
import { calcAge, calcAgeGroup } from '../src/modules/action'
import { mkdirSync } from 'fs'
import { json_to_csv, to_csv } from '@beenotung/tslib/csv'

let select_action_scores = db.prepare<
  void[],
  {
    action_id: number
    action_name: string
    version: string
  }
>(/* sql */ `
select
  action_id
, action.name as action_name
, version
from action_sample_score
inner join action_sample on action_sample.id = action_sample_id
inner join action on action.id = action_id
left join action_sample_score_check
  on action_sample_score.id = action_sample_score_id
  and checker = 'round_1'
group by action_id, version
order by action_id, version
`)

type Sample = {
  sampler_id: number
  gender: string
  date_of_birth: string
  score: number
  action_score_accuracy: number | null
  face_landmark_accuracy: number | null
  upload_time: number
}

let select_sample = db.prepare<
  { action_id: number; version: string },
  Sample
>(/* sql */ `
select
  sampler_id
, gender
, date_of_birth
, score_max as score
, action_score_accuracy
, face_landmark_accuracy
, action_sample.upload_time
from action_sample_score
inner join action_sample on action_sample.id = action_sample_id
inner join action on action.id = action_id
inner join sampler_demographic on sampler_demographic.id = sampler_id
left join action_sample_score_check
  on action_sample_score.id = action_sample_score_id
  and checker = 'round_1'
where action_id = :action_id
  and version = :version
  and sampler_demographic.inclusion_in_main_study = 'yes'
`)

function groupByGender(samples: Sample[]) {
  let groups = binArrayBy(samples, sample => sample.gender)
  let anova_result =
    samples.length < 15
      ? null
      : anova.oneWay(
          samples.map(sample => sample.score),
          samples.map(sample => sample.gender),
        )
  let min_group_size = Math.min(
    ...Array.from(groups, ([gender, samples]) => samples.length),
  )
  return {
    'by': 'gender',
    min_group_size,
    'p_value': !anova_result ? 'N/A' : anova_result.pValue,
    'degree_of_freedom': !anova_result ? 'N/A' : anova_result.freedom,
    'p < 0.05': !anova_result ? 'N/A' : anova_result.pValue < 0.05,
    'groups': Array.from(groups, ([gender, samples]) => {
      return {
        group_name: gender,
        count: samples.length,
        mean: average(samples.map(sample => sample.score)),
        std_dev: standard_deviation(samples.map(sample => sample.score)),
      }
    }),
  }
}

function groupByAge(samples: Sample[]) {
  let groups = binArrayBy(samples, sample => {
    let age = calcAge(sample)
    let age_group = calcAgeGroup(age)
    return age_group
  })
  return Array.from(groups, ([age_group, samples]) => {
    return {
      group_name: age_group,
      count: samples.length,
      mean: average(samples.map(sample => sample.score)),
      std_dev: standard_deviation(samples.map(sample => sample.score)),
    }
  })
}

let action_scores = select_action_scores.all()

let results: object[] = []
let formula_results: object[] = []
let face_landmark_results: object[] = []

let all_rows: object[] = []
let exclude_inaccurate_rows: object[] = []
let accuracy_only_rows: object[] = []

mkdirSync('res/anova', { recursive: true })

for (let { action_id, action_name, version } of action_scores) {
  let samples = select_sample.all({
    action_id,
    version,
  })
  function filter_group(filter: string, samples: Sample[]) {
    let total = samples.length
    let unrated = samples.filter(
      sample => sample.action_score_accuracy == null,
    ).length
    if (unrated == total) {
      return []
    }
    let result = {
      action_id,
      action_name,
      version,
      total,
      unrated,
      all: {
        count: samples.length,
        mean: average(samples.map(sample => sample.score)),
        std_dev: standard_deviation(samples.map(sample => sample.score)),
      },
      by_gender: groupByGender(samples),
      by_age: groupByAge(samples),
    }
    results.push(result)
    let rows = [
      {
        group: 'all',
        count: result.all.count,
        mean: result.all.mean,
        std_dev: result.all.std_dev,
      },
      ...result.by_gender.groups.map(group => ({
        group: group.group_name,
        count: group.count,
        mean: group.mean,
        std_dev: group.std_dev,
      })),
      ...result.by_age.map(group => ({
        group: group.group_name,
        count: group.count,
        mean: group.mean,
        std_dev: group.std_dev,
      })),
    ]
    saveFile(
      `res/by-demographic/${action_id}: ${action_name} (${version}) (${filter}).csv`,
      to_csv(json_to_csv(rows)),
    )
    return rows.map(row => ({
      action: `${action_id}: ${action_name} (${version})`,
      ...row,
    }))
  }
  all_rows.push(...filter_group('include-all', samples))
  // samples.filter(sample => sample.action_score_accuracy != null),
  exclude_inaccurate_rows.push(
    ...filter_group(
      'exclude-inaccurate',
      samples.filter(sample => sample.action_score_accuracy! > 0),
    ),
  )
  accuracy_only_rows.push(
    ...filter_group(
      'accuracy-only',
      samples.filter(sample => sample.action_score_accuracy == 1),
    ),
  )

  let action_score_accuracy_groups = binArrayBy(
    samples,
    sample => sample.action_score_accuracy,
  )
  let face_landmark_accuracy_groups = binArrayBy(
    samples,
    sample => sample.face_landmark_accuracy,
  )
  if (
    (action_score_accuracy_groups.get(1)?.length ?? 0) +
    (action_score_accuracy_groups.get(0.5)?.length ?? 0) +
    (action_score_accuracy_groups.get(0)?.length ?? 0)
  ) {
    formula_results.push({
      action_id,
      action_name,
      version,
      total_samples: samples.length,
      accurate: action_score_accuracy_groups.get(1)?.length ?? 0,
      partially_accurate: action_score_accuracy_groups.get(0.5)?.length ?? 0,
      inaccurate: action_score_accuracy_groups.get(0)?.length ?? 0,
    })
  }
  if (
    (face_landmark_accuracy_groups.get(1)?.length ?? 0) +
    (face_landmark_accuracy_groups.get(0.5)?.length ?? 0) +
    (face_landmark_accuracy_groups.get(0)?.length ?? 0)
  ) {
    face_landmark_results.push({
      action_id,
      action_name,
      version,
      total_samples: samples.length,
      accurate: face_landmark_accuracy_groups.get(1)?.length ?? 0,
      partially_accurate: face_landmark_accuracy_groups.get(0.5)?.length ?? 0,
      inaccurate: face_landmark_accuracy_groups.get(0)?.length ?? 0,
    })
  }
}

saveFile('res/anova.json', results)

saveFile('res/formula-accuracy.csv', to_csv(json_to_csv(formula_results)))
saveFile(
  'res/face-landmark-accuracy.csv',
  to_csv(json_to_csv(face_landmark_results)),
)

saveFile('res/by-demographic/all-rows.csv', to_csv(json_to_csv(all_rows)))
saveFile(
  'res/by-demographic/exclude-inaccurate-rows.csv',
  to_csv(json_to_csv(exclude_inaccurate_rows)),
)
saveFile(
  'res/by-demographic/accuracy-only-rows.csv',
  to_csv(json_to_csv(accuracy_only_rows)),
)

process.exit(0)
