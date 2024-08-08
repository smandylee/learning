import { readFileSync, readdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import {
  csv_to_json,
  from_csv,
  json_to_csv,
  to_csv,
} from '@beenotung/tslib/csv'
import { float, object } from 'cast.ts'
import { average, median } from '@beenotung/tslib/array'
import { fix_precision } from './number'
import { startTimer } from '@beenotung/tslib/timer'
import { createInterface } from 'readline'

let dir = 'res'
let filenames = readdirSync(dir)

let parser = object({
  '測定時間（秒）': float(),
  '測定値（kPa）': float(),
})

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

let timer = startTimer('scan csv files')
timer.setEstimateProgress(filenames.length)
for (let filename of filenames) {
  // e.g. "004_A4(1).csv"
  let match = filename.match(/^(\d+)_A4\((\d+)\)\.csv$/)
  if (!match) {
    continue
  }
  let subject_code = match[1]
  let trial = match[2]

  if (trial != '1') {
    continue
  }

  function parseFile(filename: string) {
    timer.tick()
    let file = join(dir, filename)
    let text = readFileSync(file).toString()
    let lines = text.split('\n')

    function skip(expected_prefix: string) {
      if (!expected_prefix && lines[0].trim()) {
        console.log('expect empty line:', {
          line: lines[0],
        })
        throw new Error('missing empty line, file: ' + file)
      }
      if (!lines[0].trim().startsWith(expected_prefix)) {
        console.error({
          expected_prefix,
          line: lines[0],
        })
        throw new Error('missing expected prefix, file: ' + file)
      }
      lines.splice(0, 1)
    }

    skip(`氏名,${subject_code}`)
    skip(`測定日時,`)
    skip(``)
    skip(`1回目,,,`)
    skip(`最大値（kPa）,`)
    skip(`目標圧（kPa）,`)

    let header = `測定時間（秒）,測定値（kPa）,,`
    skip(header)
    lines.unshift(header)

    text = lines.join('\n')
    let rows = csv_to_json(from_csv(text))
    return rows.map(row => parser.parse(row))
  }

  function parseRangeSample(filename: string) {
    let rows = parseFile(filename)
    let max = 0
    for (let row of rows) {
      let input = parser.parse(row)
      let value = input['測定値（kPa）']
      if (value >= max) {
        max = value
      }
    }
    return max
  }

  function parseDurationSample(filename: string) {
    let rows = parseFile(filename)

    function scanDuration(offset: number) {
      let start_index = 0
      for (let i = offset; i < rows.length; i++) {
        if (rows[i]['測定値（kPa）'] >= value_threshold) {
          start_index = i
          break
        }
      }

      let end_index = 0
      for (let i = start_index; i < rows.length; i++) {
        if (rows[i]['測定値（kPa）'] < value_threshold) {
          end_index = i
          break
        }
      }

      let start_time = rows[start_index]['測定時間（秒）']
      let end_time = rows[end_index]['測定時間（秒）']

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
      throw new Error(`no peak exceed the threshold: ${value_threshold}（秒）`)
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
    parseRangeSample(`${subject_code}_A4(1).csv`),
    parseRangeSample(`${subject_code}_A4(2).csv`),
    parseRangeSample(`${subject_code}_A4(3).csv`),
  ]
  let max_value = average(max_values)
  max_value = fix_precision(max_value)

  let value_threshold = max_value * 0.7
  value_threshold = fix_precision(value_threshold)

  let durations = [
    parseDurationSample(`${subject_code}_A4(4).csv`),
    parseDurationSample(`${subject_code}_A4(5).csv`),
    parseDurationSample(`${subject_code}_A4(6).csv`),
  ]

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
}

let file = 'summary.csv'
timer.next('save to ' + file)

writeFileSync(file, to_csv(json_to_csv(result)))

timer.end()

let io = createInterface({
  input: process.stdin,
  output: process.stdout,
})

io.question('Please any key to leave...', ans => {
  io.close()
})
