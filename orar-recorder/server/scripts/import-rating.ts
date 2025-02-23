import { from_csv } from '@beenotung/tslib'
import { filter, count, find } from 'better-sqlite3-proxy'
import { readFileSync } from 'fs'
import { proxy } from '../src/proxy'
import { db } from '../src/db'

let file = 'res/Data_Input(AI data checking (feb) round 1).csv'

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

let select_score = db.prepare<
  {
    version: string
    action_id: number
    sampler_id: number
    checker: string
  },
  {
    score_id: number
    check_id: number | null
  }
>(/* sql */ `
select
  action_sample_score.id as score_id
, action_sample_score_check.id as check_id
from action_sample_score
inner join action_sample on action_sample.id = action_sample_id
left join action_sample_score_check on action_sample_score.id = action_sample_score_id
  and checker = :checker
where version = :version
  and action_id = :action_id
  and sampler_id = :sampler_id
`)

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

function formatAccuracy(accuracy: number | null): string {
  switch (accuracy) {
    case 0:
      return 'inaccurate'
    case 0.5:
      return 'partially accurate'
    case 1:
      return 'accurate'
    default:
      return ''
  }
}

assertCell('A', 3, 'Condition')
assertCell('B', 3, 'subj code (yellow boxes = exclude in main study)')
assertCell(
  'O',
  2,
  'accuracy (0=wrong video, 1=inaccurate, 2=partially accurate, 3=accurate)',
)

function importRating(args: {
  action_score_accuracy_col: string
  action_text: string
  checker: string
}) {
  let { action_score_accuracy_col: col, action_text, checker } = args

  assertCell(col, 3, action_text)

  let { action_id, version } = parseAction(action_text)

  for (let row = 4; row <= 187; row++) {
    let subject_code = parseSubjectCode(getCell('B', row))
    let accuracy_text = getCell(col, row)
    let accuracy = parseAccuracy(accuracy_text)

    let sampler = find(proxy.sampler, { code: subject_code })
    if (!sampler) {
      throw new Error(`sampler "${subject_code}" not found`)
    }
    let sampler_id = sampler.id!
    let demographic = proxy.sampler_demographic[sampler_id]
    if (demographic?.inclusion_in_main_study != 'yes') {
      /* this subject is not included in the main study */
      continue
    }

    let score = select_score.get({
      action_id,
      checker,
      sampler_id,
      version,
    })
    if (!score) {
      if (accuracy == null) {
        /* skip extra record without rating */
        continue
      }
      throw new Error(
        `score not found for action: "${action_text}", sampler: "${subject_code}"`,
      )
    }

    if (!score.check_id) {
      /* score row does not exist */
      proxy.action_sample_score_check.push({
        action_sample_score_id: score.score_id,
        checker,
        action_score_accuracy: accuracy,
        face_landmark_accuracy: null,
      })
      continue
    }

    /* check row already exists */
    let check = proxy.action_sample_score_check[score.check_id]

    if (check.action_score_accuracy == accuracy) {
      /* already the same */
      continue
    }

    if (accuracy == null) {
      /* the rating was directly input in the website, not in excel */
      continue
    }

    if (check.action_score_accuracy == null) {
      /* import new rating */
      check.action_score_accuracy = accuracy
      continue
    }

    /* inconsistent accuracy */
    console.debug('Inconsistent accuracy:', {
      action_text,
      subject_code,
      // score,
      accuracy: {
        db: formatAccuracy(check.action_score_accuracy),
        excel: formatAccuracy(accuracy),
      },
    })
    // throw new Error(`Inconsistent accuracy for action`)
  }
}

importRating({
  action_score_accuracy_col: 'O',
  action_text: '2: Frowning v1',
  checker: 'round_1',
})
