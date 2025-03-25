import { mkdirSync } from 'fs'
import { proxy } from './src/proxy'
import * as xlsx from 'xlsx'
import { int, number, object, optional, string, values } from 'cast.ts'
import { backupDB, db, dbFile } from './src/db'
import { filter, find, seedRow, truncate } from 'better-sqlite3-proxy'
import { env } from './src/env'
import { get_word } from './src/word'
import { migrateLog } from './src/log-store'
import { renameFile } from './src/fs'
import { formatActionNameForFilename } from './src/format'
import { startTimer } from '@beenotung/tslib'

let sheetFilename = './List of tasks for ORAR v1.4.xlsx'

let excelRowParser = object({
  'old order': optional(int()),
  'new order': int(),
  'Task Category': string(),
  'Tasks': string(),
  'Instructions': string(),
  'Duration (seconds)': number(),
  'Voice only?': values(['YES' as const, 'NO' as const]),
})

let fix_video_extname = db.prepare(/* sql */ `
update file
set original_filename = 'record.mkv'
where original_filename = 'record.x-matroska'
`)

async function main() {
  fix_video_extname.run()

  // add action_id for action_sample_score, to allow multi formula versions for face-at-rest videos
  db.transaction(() => {
    let timer = startTimer('patch action_id')
    let rows = filter(proxy.action_sample_score, { action_id: null })
    timer.setEstimateProgress(rows.length)
    for (let row of rows) {
      let filename = row.action_sample!.file!.filename
      let action_name = formatActionNameForFilename(
        row.action_sample!.action!.name,
      )
      let version = row.version
      row.action_id = row.action_sample!.action_id
      renameFile(
        row.score_min_file!,
        'uploads/sample',
        `${filename}-${action_name}-${version}-min.jpg`,
      )
      renameFile(
        row.score_max_file!,
        'uploads/sample',
        `${filename}-${action_name}-${version}-max.jpg`,
      )
      timer.tick()
    }
    timer.end()
  })()

  //對於病人的初始狀況進行評估，通過醫療數據對其健康狀況進行預處理
  proxy.level[1] ||= { name: 'Healthy' }
  proxy.level[2] ||= { name: 'Slightly Limited' }
  proxy.level[3] ||= { name: 'Limited' }
  proxy.level[4] ||= { name: 'Severely Limited' }

  let ohip14_questions = [
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）而咀嚼食物有困難?',
    '你有幾多時候因為口腔或牙齒的問題（包括真牙和假牙）令你發音有困難?',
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
  ohip14_questions.forEach((question, i) => {
    proxy.ohip14_question[i + 1] ||= {
      question,
    }
  })

  let eat10_questions = [
    '我的吞嚥問題令我體重減輕。',
    '我的吞嚥問题令我不能如以前一樣外出用膳。',
    '我喝飲料時要花很多力氣。',
    '我吃固體食物時要花很多力氣。',
    '我吞藥丸的時候要花很多力氣。',
    '吞嚥的過程會引起痛楚。',
    '我的吞嚥能力令我不能享受用膳。',
    '我進食後會感到喉嚨黏有東西。',
    '我進食時會咳嗽。',
    '吞嚥的過程使我感到有壓力。',
  ]
  eat10_questions.forEach((question, i) => {
    proxy.eat10_question[i + 1] ||= {
      question,
    }
  })

  // 1-9 for internal testing
  // 10-300 for data collection
  // 555 for demo
  for (let id = 1; id <= 300; id++) {
    if (id in proxy.sampler) continue
    let code = id.toString().padStart(3, '0')
    proxy.sampler[id] = {
      code,
      name: 'Trial Subject ' + id,
      level_id: 1,
    }
  }
  proxy.sampler[555] ||= {
    code: '555',
    name: 'Demo Subject',
    level_id: 1,
  }

  await migrateLog()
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
    final_size: null,
    duration: null,
    resolution: null,
    sample_rate: null,
    volume: null,
    payload_start_time: null,
    payload_finish_time: null,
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
    final_size: null,
    duration: null,
    resolution: null,
    sample_rate: null,
    volume: null,
    payload_start_time: null,
    payload_finish_time: null,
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
    final_size: null,
    duration: null,
    resolution: null,
    sample_rate: null,
    volume: null,
    payload_start_time: null,
    payload_finish_time: null,
  }

  mkdirSync('uploads/action', { recursive: true })

  let workbook = xlsx.readFile(sheetFilename)

  let sheetName = workbook.SheetNames[0]
  let worksheet = workbook.Sheets[sheetName]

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
        score_average: null,
        score_standard_deviation: null,
      }
    }
  })()

  function split_words(text: string) {
    return (
      text
        .split('\n')
        .flatMap(s => s.split('\t'))
        // .flatMap(s => s.split(' '))
        .map(s => s.trim())
        .filter(s => s.length > 0)
    )
  }

  type WordField = 'is_animal' | 'is_fruit' | 'is_transport'
  function seed_words(text: string, field: WordField) {
    let words = split_words(text)
    for (let word of words) {
      let row = get_word(word)
      function set_field(field: WordField, value: boolean) {
        let existing: null | 1 | 0 = row[field] as any
        let new_value = value ? 1 : 0
        if (existing !== new_value) {
          row[field] = value
        }
      }
      if (field == 'is_animal') {
        set_field('is_animal', true)
        set_field('is_fruit', false)
        set_field('is_transport', false)
      } else if (field == 'is_fruit') {
        set_field('is_animal', false)
        set_field('is_fruit', true)
        set_field('is_transport', false)
      } else if (field == 'is_transport') {
        set_field('is_animal', false)
        set_field('is_fruit', false)
        set_field('is_transport', true)
      }
    }
  }

  let fruits = `
橙	蘋果	荔枝	蓮霧	火龍果	車厘茄	士多啤梨
梨	啤梨	龍眼	柚子	牛油果	蔓越莓	大樹菠蘿
桃	布冧	藍藻	釋迦	桃駁梨	龍珠果	黑加侖子
柑	木瓜	石榴	杏桃	哈蜜瓜	蕃茄仔	番鬼荔枝
桔	香蕉	沙梨	香瓜	奇異果		
柿	提子	枇杷	葡萄	車厘子		
	蜜瓜	蟠桃	櫻桃	蛇皮果		
	林柿	碌柚	蜜柑	水晶梨		
	西柚	菱角		水蜜桃		
	檸檬	蕃茄		葡提子		
	蘋果	草莓		沙田柚		
	榴槤	楊桃		熱情果		
	山竹	紅柿		番石榴		
	雪梨	椰子		紅毛丹		
	芒果	蜜桃		無花果		
	菠蘿	大蕉		青蘋果		
	西莓	青椒		人參果		
	紅莓	香梨		猴頭果		
	藍莓	貢梨		牛奶蕉		
	西瓜	鴨梨		青提子		
	南瓜			百香果		
`
  let transport = `
船	火車	快艇	舢舨	飛翼船	滑翔機	天星小輛
轎	電車	木船		電單車	潛水艇	渡海小輪
	巴士	警車		直昇機	戰鬥機	水上的士
	地鐵	輕軌		綿羊仔	手推車	水上單車
	高鐵	城軌		電動車	傷殘車	單軌列車
	輛船	輪椅		四驅車	救護車	遠洋輪船
	汽車	艇仔		獨木舟	火燭車	小型飛機
	的士	纜車		坦克車	旅遊巴	無軌列車
	輕鐵	遊艇		裝甲車	新幹線	電動巴士
	單車	渡輪		大炮車	風火輪	磁浮列車
	飛機	汽船		太空船	客貨van	航空母艦
	小巴	小輪		三輪車	貨櫃船	
	滑板	輪船		木頭車	三腳雞 (篤篤)	
	飛機	貨車		降落傘	氫氣球	
	郵輛	van仔		人力車	穿梭機	
	軍艦	吊車		私家車	自行車	
	帆船	貨van		吉普車	獨輪車	
	飛船	村巴		農夫車	嬰兒車	
	馬車	西鐵		摩托車	泥頭車	
	牛車	港鐵		平衡車		
	火箭	艇仔		滑行車		
`
  seed_words(fruits, 'is_fruit')
  seed_words(transport, 'is_transport')
}
main().catch(e => console.error(e))
