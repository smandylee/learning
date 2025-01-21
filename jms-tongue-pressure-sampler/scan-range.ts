import { startTimer } from '@beenotung/tslib/timer'
import { join } from 'path'
import { readdirSync, writeFileSync } from 'fs'
import { parseFile } from './file'

let dir = 'res'
let filenames = readdirSync(dir)

let skippedFiles: string[] = []
let values: number[] = []
let min = Infinity
let max = -Infinity

let timer = startTimer('scan csv files')
timer.setEstimateProgress(filenames.length)
for (let filename of filenames) {
  // e.g. "004_C2(1).csv" or "033_C2 (3)"
  let match = filename.match(/^(\d+)_C2\s*\((\d+)\)\.csv$/)
  if (!match) {
    skippedFiles.push(filename)
    timer.tick()
    continue
  }
  let subject_code = match[1]
  let trial = match[2]

  let file = join(dir, filename)
  let rows = parseFile({ file, subject_code: '' })
  for (let row of rows) {
    values.push(row.kPa)
    min = Math.min(min, row.kPa)
    max = Math.max(max, row.kPa)
  }
  timer.tick()
}
timer.end()

if (skippedFiles.length > 0) {
  console.log('skipped files:', skippedFiles)
}

console.log({ min, max })

writeFileSync('range.csv', values.join('\n') + '\n')
