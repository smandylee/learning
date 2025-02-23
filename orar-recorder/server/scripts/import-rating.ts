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
    let value = col.charCodeAt(0) - 'A'.charCodeAt(0) + 1
    acc = acc * 26 + value
    col = col.slice(1)
  }
  return acc - 1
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
  face_landmark_accuracy_col: string
  action_text: string
  checker: string
  conflict_policy: 'follow-excel' | 'skip'
}) {
  let { action_text, checker, conflict_policy } = args

  assertCell(args.action_score_accuracy_col, 3, action_text)
  assertCell(args.face_landmark_accuracy_col, 3, action_text)

  let { action_id, version } = parseAction(action_text)

  for (let row = 4; row <= 187; row++) {
    let subject_code = parseSubjectCode(getCell('B', row))

    let action_score_accuracy_text = getCell(
      args.action_score_accuracy_col,
      row,
    )
    let action_score_accuracy = parseAccuracy(action_score_accuracy_text)

    let face_landmark_accuracy_text = getCell(
      args.face_landmark_accuracy_col,
      row,
    )
    let face_landmark_accuracy = parseAccuracy(face_landmark_accuracy_text)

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
      if (action_score_accuracy == null && face_landmark_accuracy == null) {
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
        action_score_accuracy,
        face_landmark_accuracy,
      })
      continue
    }

    /* check row already exists */
    let check = proxy.action_sample_score_check[score.check_id]

    let action_score_accuracy_not_matched =
      action_score_accuracy != null &&
      check.action_score_accuracy != null &&
      action_score_accuracy != check.action_score_accuracy

    let face_landmark_accuracy_not_matched =
      face_landmark_accuracy != null &&
      check.face_landmark_accuracy != null &&
      face_landmark_accuracy != check.face_landmark_accuracy

    /* update database for new rating */
    if (
      /* has rating in excel */
      action_score_accuracy != null &&
      /* no rating in db */
      (check.action_score_accuracy == null ||
        /* has conflict but follow excel */
        (check.action_score_accuracy != action_score_accuracy &&
          conflict_policy == 'follow-excel'))
    ) {
      check.action_score_accuracy = action_score_accuracy
    }
    if (
      /* has rating in excel */
      face_landmark_accuracy != null &&
      /* no rating in db */
      (check.face_landmark_accuracy == null ||
        /* has conflict but follow excel */
        (check.face_landmark_accuracy != face_landmark_accuracy &&
          conflict_policy == 'follow-excel'))
    ) {
      check.face_landmark_accuracy = face_landmark_accuracy
    }

    if (
      (action_score_accuracy_not_matched ||
        face_landmark_accuracy_not_matched) &&
      conflict_policy != 'follow-excel'
    ) {
      /* inconsistent accuracy */
      // console.debug('Inconsistent accuracy:', {
      //   action_text,
      //   subject_code,
      //   score,
      //   // action_score_accuracy: {
      //   //   db: formatAccuracy(check.action_score_accuracy),
      //   //   excel: formatAccuracy(action_score_accuracy),
      //   // },
      //   face_landmark_accuracy: {
      //     db: formatAccuracy(check.face_landmark_accuracy),
      //     excel: formatAccuracy(face_landmark_accuracy),
      //   },
      // })
      // throw new Error(`Inconsistent accuracy for action`)
    }
  }
}

;`
conflict_skip [O,AA] 2: Frowning v1
conflict_skip [P,AB] 3: Open jaw wide v2
conflict_skip [Q,AC] 3: Open jaw wide v3
conflict_skip [R,AD] 4: Jaw left v1
conflict_skip [S,AE] 4: Jaw left v2
conflict_skip [T,AF] 5: Jaw right v1
conflict_follow_excel [U,AG] 5: Jaw right v2
conflict_follow_excel [V,AH] 6: Lip retraction v1
conflict_follow_excel [W,AI] 7: Lip protrusion v1
conflict_follow_excel [X,AJ] 7: Lip protrusion v2
conflict_follow_excel [Y,AK] 12: Puff Cheek v1
conflict_follow_excel [Z,AL] 12: Puff Cheek v2
`
  .trim()
  .split('\n')
  // .slice(6, 12)
  .forEach((line, index) => {
    let parts = line.trim().split(' ')
    let conflict_policy: 'follow-excel' | 'skip'
    switch (parts.shift()) {
      case 'conflict_skip':
        conflict_policy = 'skip'
        break
      case 'conflict_follow_excel':
        conflict_policy = 'follow-excel'
        break
      default:
        throw new Error(`unknown conflict policy "${parts.shift()}"`)
    }
    let [action_score_accuracy_col, face_landmark_accuracy_col] = parts[0]
      .replace('[', '')
      .replace(']', '')
      .split(',')
    let action_text = parts.slice(1).join(' ')
    importRating({
      action_score_accuracy_col,
      face_landmark_accuracy_col,
      action_text,
      checker: 'round_1',
      conflict_policy,
    })
  })
