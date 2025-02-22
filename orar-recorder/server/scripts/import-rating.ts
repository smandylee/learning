import { from_csv } from '@beenotung/tslib'
import { filter, count, find } from 'better-sqlite3-proxy'
import { readFileSync } from 'fs'
import { proxy } from '../src/proxy'
import { db } from '../src/db'

let file = 'res/Data_Input(AI data checking (feb)).csv'

let select_action = db
  .prepare<{ action_id: number; version: string }, string>(
    /* sql */ `
select
  action.name
from action_sample_score
inner join action_sample on action_sample.id = action_sample_id
inner join action on action.id = action_id
where action_id = :action_id
  and version = :version
`,
  )
  .pluck()

let text = readFileSync(file, 'utf-8')
let rows = from_csv(text)

function getCell(col: string, row: number) {
  return rows[row - 1][parseCol(col)]
}

function assertCell(col: string, row: number, content: string) {
  let value = getCell(col, row)
  if (value !== content) {
    throw new Error(
      `cell ${col}${row} is ${JSON.stringify(value)}, but expected ${JSON.stringify(content)}`,
    )
  }
}

function parseCol(col: string) {
  let acc = 0
  while (col.length > 0) {
    let value = col.charCodeAt(0) - 'A'.charCodeAt(0)
    acc = acc * 26 + value
    col = col.slice(1)
  }
  return acc
}

function parseAction(
  /** e.g. "2: Frowning v1" */
  text: string,
) {
  let action_id = +text.split(':')[0]
  let version = text.split(' ').pop()!
  let name = select_action.get({ action_id, version })
  if (text == `${action_id}: ${name} ${version}`) {
    return { action_id, version }
  }
  throw new Error(`action "${text}" not found`)
}

function parseSubjectCode(text: string) {
  return text.padStart(3, '0')
}

function parseAccuracy(text: string) {
  text = text.toLowerCase().trim()
  switch (text) {
    case '1':
      return 0
    case '2':
      return 0.5
    case '3':
      return 1
    case 'accurate':
      return 1
    case 'partially accurate':
      return 0.5
    case 'inaccurate':
      return 0
    case '':
    case 'n/a':
    case 'face block':
      return null
    default:
      throw new Error(`unknown accuracy "${text}"`)
  }
}

assertCell('A', 3, 'Condition')
assertCell('B', 3, 'subj code (yellow boxes = exclude in main study)')
assertCell(
  'O',
  2,
  'accuracy (0=wrong video, 1=inaccurate, 2=partially accurate, 3=accurate)',
)

assertCell('O', 3, '2: Frowning v1')
let action = parseAction('2: Frowning v1')
for (let row = 4; row <= 187; row++) {
  let subject_code = parseSubjectCode(getCell('B', row))
  let accuracy = parseAccuracy(getCell('O', row))
  console.log({ subject_code, accuracy })
}
