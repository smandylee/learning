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

  let question_id = 0 //标注问题id
  let question_option_id = 0 //标注选项id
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
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而進食時覺得不舒服?',
    '你有幾多時候口腔裏有些地方碰到它就會覺得痛（不碰到就不覺得痛）？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而影響到你的心情？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而令你覺得自己好慘？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而覺得食物不是那麼美味？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而在用膳中途需要整理牙齒或假牙方能繼續進食？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而令你不安？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而在其他人面前覺得尷尬？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而不想逛街，不想見人？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而和其他人相處有困難？',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而令你什麼也做不到?',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而令你難以盡全力去工作？',
  ]
  for (let question of questions) {
    seedQuestion({
      question,
      options,
    })
  }

  function generateQuestionnaireHTML() {
    let questionnaireHTML = '<h1>口腔健康問卷調查<h1>'
    questionnaireHTML += '<from id="questionnaireForm">'
    for (const qId in proxy.question) {
      const question = proxy.question[qId]
      const optionsForQuestion = proxy.question_option
        .filter(o => o.question_id === parseInt(qId))
        .map(o => o.choice)

      questionnaireHTML += `<p>${question.content}</p>`
      questionnaireHTML += `<input type="radio" name="${qId}" value="無" id="q${qId}无"><label for="q${qId}无">無</label><br>`
      questionnaireHTML += `<input type="radio" name="${qId}" value="好少有" id="q${qId}好少有"><label for="q${qId}好少有">好少有</label><br>`
      questionnaireHTML += `<input type="radio" name="${qId}" value="間中有" id="q${qId}間中有"><label for="q${qId}間中有">間中有</label><br>`
      questionnaireHTML += `<input type="radio" name="${qId}" value="多數有" id="q${qId}多數有"><label for="q${qId}多數有">多數有</label><br>`
      questionnaireHTML += `<input type="radio" name="${qId}" value="成日都有" id="q${qId}成日都有"><label for="q${qId}成日都有">成日都有</label><br>`
    }
    questionnaireHTML += '<button type="submit">提交</button>'
    questionnaireHTML += '</form>'
    return questionnaireHTML
  }
  document.body.innerHTML = generateQuestionnaireHTML()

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
