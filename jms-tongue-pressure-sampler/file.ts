import { from_csv } from '@beenotung/tslib/csv'
import { csv_to_json } from '@beenotung/tslib/csv'
import { float } from 'cast.ts'
import { object } from 'cast.ts'
import { readFileSync } from 'fs'

let parser = object({
  second: float(),
  kPa: float(),
})

export function parseFile(args: { file: string; subject_code: string }) {
  let { file, subject_code } = args

  let text = readFileSync(file).toString()
  let lines = text.split('\n').map(line => line.trim())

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

  let lang = text.trimStart().startsWith('氏名') ? 'ja' : 'en'

  skip(lang == 'ja' ? `氏名,${subject_code}` : `Name,${subject_code}`)
  skip(lang == 'ja' ? `測定日時,` : `Measurement Date & time:,`)
  skip(``)
  skip(lang == 'ja' ? `1回目,,,` : `1st,,,`)
  skip(lang == 'ja' ? `最大値（kPa）,` : `Maximum(kPa),`)
  skip(lang == 'ja' ? `目標圧（kPa）,` : `Target(kPa),`)

  skip(lang == 'ja' ? `測定時間（秒）,測定値（kPa）,,` : `Measurement time (second),Measurement value (kPa),,`)
  lines.unshift('second,kPa,,')

  text = lines.join('\n')
  let rows = csv_to_json(from_csv(text))
  return rows.map(row => parser.parse(row))
}
