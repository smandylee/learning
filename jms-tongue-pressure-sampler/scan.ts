import { existsSync, readFileSync, readdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import {
  csv_to_json,
  from_csv,
  json_to_csv,
  to_csv,
} from '@beenotung/tslib/csv'
import { float, object } from 'cast.ts'
import { average, binArrayBy, median } from '@beenotung/tslib/array'
import { fix_precision } from './number'
import { startTimer } from '@beenotung/tslib/timer'
import { createInterface } from 'readline'
import { parseFile } from './file'
import { files } from './scan-name'

let result: {
  'subject_code': string
  'max value (kPa)': number
  'value threshold (kPa)': number
  'max duration (second)': number
  'average duration (second)': number
  'median duration (second)': number
  'max value sample 1 (kPa)': number
  'max value sample 2 (kPa)': number
  'max value sample 3 (kPa)': number
  'duration sample 4 (second)': number
  'duration sample 5 (second)': number
  'duration sample 6 (second)': number
}[] = []

let incompleteSubjects: { subject_code: string; trials: number[] }[] = []

let zeroDurationSubjects: {
  subject_code: string
  trials: number[]
  value_threshold: number
}[] = []

let subjects = Array.from(binArrayBy(files, file => file.subject_code).values())

let timer = startTimer('scan csv files')
timer.setEstimateProgress(subjects.length)
for (let files of subjects) {
  let subject_code = files[0].subject_code
  let trials = files.length

  if (trials != 6) {
    incompleteSubjects.push({
      subject_code,
      trials: files.map(file => file.trial),
    })
    timer.tick()
    continue
  }

  function parseRangeSample(file: string) {
    let rows = parseFile({ file, subject_code: '' })
    if (!rows) {
      return null
    }
    let max = 0
    for (let row of rows) {
      let value = row.kPa
      if (value >= max) {
        max = value
      }
    }
    return max
  }

  function parseDurationSample(file: string) {
    let rows = parseFile({ file, subject_code: '' })
    if (!rows) {
      return null
    }

    function scanDuration(offset: number) {
      let start_index = 0
      for (let i = offset; i < rows.length; i++) {
        if (rows[i].kPa >= value_threshold) {
          start_index = i
          break
        }
      }

      let end_index = 0
      for (let i = start_index; i < rows.length; i++) {
        if (rows[i].kPa < value_threshold) {
          end_index = i
          break
        }
      }

      let start_time = rows[start_index].second
      let end_time = rows[end_index].second

      let duration = end_time - start_time
      duration = fix_precision(duration)

      return {
        start_time,
        end_time,
        start_index,
        end_index,
        duration,
      }
    }

    let durations: number[] = []

    let result = scanDuration(0)
    if (result.duration == 0) {
      // throw new Error(`no peak exceed the threshold: ${value_threshold}（秒）`)
    }
    durations.push(result.duration)

    for (;;) {
      result = scanDuration(result.end_index)
      if (result.duration == 0) {
        break
      }
      durations.push(result.duration)
    }

    return Math.max(...durations)
  }

  let max_values = [
    parseRangeSample(files.find(file => file.trial == 1)!.file),
    parseRangeSample(files.find(file => file.trial == 2)!.file),
    parseRangeSample(files.find(file => file.trial == 3)!.file),
  ].filter(x => x != null)
  let max_value = average(max_values)
  max_value = fix_precision(max_value)

  let value_threshold = max_value * 0.7
  value_threshold = fix_precision(value_threshold)

  let durations = [
    parseDurationSample(files.find(file => file.trial == 4)!.file),
    parseDurationSample(files.find(file => file.trial == 5)!.file),
    parseDurationSample(files.find(file => file.trial == 6)!.file),
  ].filter(x => x != null)

  if (durations.some(d => d == 0)) {
    zeroDurationSubjects.push({
      subject_code,
      trials: durations
        .map((duration, index) => ({ duration, index }))
        .filter(trial => trial.duration == 0)
        .map(trial => trial.index + 1 + 3),
      value_threshold,
    })
  }

  result.push({
    'subject_code': subject_code,
    'max value (kPa)': max_value,
    'value threshold (kPa)': value_threshold,
    'max duration (second)': Math.max(...durations),
    'average duration (second)': fix_precision(average(durations)),
    'median duration (second)': fix_precision(median(durations)!),
    'max value sample 1 (kPa)': max_values[0],
    'max value sample 2 (kPa)': max_values[1],
    'max value sample 3 (kPa)': max_values[2],
    'duration sample 4 (second)': durations[0],
    'duration sample 5 (second)': durations[1],
    'duration sample 6 (second)': durations[2],
  })

  timer.tick()
}

let file = 'summary.csv'
timer.next('save to ' + file)

writeFileSync(file, to_csv(json_to_csv(result)))

timer.end()

if (incompleteSubjects.length > 0) {
  console.log(incompleteSubjects.length, 'incomplete subjects')
  let text = to_csv(
    json_to_csv(
      incompleteSubjects.map(subject => ({
        subject: subject.subject_code,
        missing_trials: [1, 2, 3, 4, 5, 6]
          .filter(trial => !subject.trials.includes(trial))
          .join(','),
      })),
    ),
    '\t',
  )
  writeFileSync('incomplete-subjects.tsv', text)
  console.log('saved to incomplete-subjects.tsv')
}

if (zeroDurationSubjects.length > 0) {
  console.log(zeroDurationSubjects.length, 'zero duration subjects')
  let text = to_csv(
    json_to_csv(
      zeroDurationSubjects.map(subject => ({
        'subject': subject.subject_code,
        'value threshold (kPa)': subject.value_threshold,
        'zero duration trials': subject.trials.join(','),
      })),
    ),
    '\t',
  )
  writeFileSync('zero-duration-subjects.tsv', text)
  console.log('saved to zero-duration-subjects.tsv')
}

let io = createInterface({
  input: process.stdin,
  output: process.stdout,
})

io.question('Please [Enter] key to leave...', ans => {
  io.close()
})
