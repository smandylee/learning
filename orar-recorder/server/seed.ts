import { mkdirSync } from 'fs'
import { proxy } from './src/proxy'
import * as xlsx from 'xlsx'
import { int, number, object, optional, string, values } from 'cast.ts'
import { backupDB, db, dbFile } from './src/db'
import { find, truncate } from 'better-sqlite3-proxy'
import { env } from './src/env'

let excelRowParser = object({
  'old order': optional(int()),
  'new order': int(),
  'Task Category': string(),
  'Tasks': string(),
  'Instructions': string(),
  'Duration (seconds)': number(),
  'Voice only?': values(['YES' as const, 'NO' as const]),
})

const workbook = xlsx.readFile('./List of tasks for ORAR v1.4.xlsx')

const sheetName = workbook.SheetNames[0]
const worksheet = workbook.Sheets[sheetName]

let fix_video_extname = db.prepare(/* sql */ `
update file
set original_filename = 'record.mkv'
where original_filename = 'record.x-matroska'
`)

async function main() {
  fix_video_extname.run()

  //對於病人的初始狀況進行評估，通過醫療數據對其健康狀況進行預處理
  proxy.level[1] ||= { name: 'Healthy' }
  proxy.level[2] ||= { name: 'Slightly Limited' }
  proxy.level[3] ||= { name: 'Limited' }
  proxy.level[4] ||= { name: 'Severely Limited' }

  proxy.question[1] ||= {
    content: '請問您的姓名？',
  }
  proxy.question[2] ||= {
    content: '請問您的年齡？',
  }

  let question_id = 0
  let question_option_id = 0
  function seedQuestion(options: { question: string; options: string[] }) {
    question_id++
    let question = proxy.question[question_id]
    if (!question) {
      proxy.question[question_id] = {
        content: options.question,
      }
    } else if (question.content != options.question) {
      question.content = options.question
    }

    let sequence = 0
    for (let text of options.options) {
      sequence++
      question_option_id++
      let option = proxy.question_option[question_option_id]
      if (!option) {
        proxy.question_option[question_option_id] = {
          question_id,
          sequence,
          choice: text,
        }
      } else if (option.choice != text) {
        option.choice = text
      }
    }
  }

  let options = ['無', '好少有', '間中有', '多數有', '成日都有']
  let questions = [
    '你有幾多時候為口腔或牙齒的問題（包括真牙和假牙）而咀嚼食物有困難?',
    '你有幾多時候口腔或牙齒的問題（包括真牙和假牙）令你發音有困難?',
  ]
  for (let question of questions) {
    seedQuestion({
      question,
      options,
    })
  }

  for (let id = 1; id <= 300; id++) {
    if (id in proxy.sampler) continue
    let code = id.toString().padStart(3, '0')
    proxy.sampler[id] = {
      code,
      name: 'Trial Subject ' + id,
      level_id: 1,
    }
  }

  await backupDB()

  if (env.NODE_ENV === 'production') {
    return
  }

  proxy.device[1] ||= {
    user_agent: 'seed',
    token: 'seed',
    admin_time: null,
  }

  //TODO make seed for action file
  proxy.file[1] ||= {
    device_id: 1,
    filename: '1-open-mouth.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '1-open-mouth.mp4',
    mimetype: 'video/mp4',
    compress_start_time: null,
    compress_finish_time: null,
    compressed_size: null,
  }
  proxy.file[2] ||= {
    device_id: 1,
    filename: '2-close-mouth.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '2-close-mouth.mp4',
    mimetype: 'video/mp4',
    compress_start_time: null,
    compress_finish_time: null,
    compressed_size: null,
  }
  proxy.file[3] ||= {
    device_id: 1,
    filename: '3-open-eyes.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '3-open-eyes.mp4',
    mimetype: 'video/mp4',
    compress_start_time: null,
    compress_finish_time: null,
    compressed_size: null,
  }

  mkdirSync('uploads/action', { recursive: true })

  const rows = xlsx.utils.sheet_to_json(worksheet)
  db.transaction(() => {
    // truncate(proxy.action_sample)
    // truncate(proxy.action)
    // truncate(proxy.action_category)
    let id = 0
    for (let row of rows) {
      id++
      let input = excelRowParser.parse(row)
      let db_row = proxy.action[id]
      if (db_row && db_row.name != input.Tasks) {
        console.log('rename task:', db_row.name, '->', input.Tasks)
      }
      proxy.action[id] = {
        action_category_id:
          find(proxy.action_category, {
            name: input['Task Category'],
          })?.id ||
          proxy.action_category.push({
            name: input['Task Category'],
          }),
        name: input.Tasks,
        desc: input.Instructions,
        file_id: null,
        cover_image: '',
        order: input['new order'],
        voice_only: input['Voice only?'] == 'YES',
        duration: input['Duration (seconds)'],
      }
    }
  })()
}
main().catch(e => console.error(e))
