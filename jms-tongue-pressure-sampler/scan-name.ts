import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

let dir = 'res'
let filenames = readdirSync(dir)

let skippedFiles: string[] = []

export let files: {
  file: string
  subject_code: string
  trial: number
}[] = []

for (let filename of filenames) {
  // e.g. "004_C2(1).csv" or "033_C2 (3)"
  let match = filename.match(/^(\d+)_C2\s*\((\d+)\)\.csv$/)
  if (!match) {
    skippedFiles.push(filename)
    continue
  }
  let subject_code = match[1]
  let trial = +match[2]

  let file = join(dir, filename)
  let text = readFileSync(file).toString().trim()
  let lines = text.split('\n')
  let line = lines[0].trim()
  let parts = line.split(',')
  let name = parts[1]
  if (name !== subject_code) {
    console.log('name mismatch:', { filename, name })
  }

  files.push({ file, subject_code, trial })
}

if (skippedFiles.length > 0) {
  console.log('skipped files:', skippedFiles)
}
