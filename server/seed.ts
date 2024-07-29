import { mkdirSync } from 'fs'
import { proxy } from './src/proxy'
import * as xlsx from 'xlsx'

interface TaskData {
  Task: string
  Instructions: string
  Duration: number
  Voice_only: boolean
}

const workbook = xlsx.readFile('./ORAR_action.xlsx')

const sheetName = workbook.SheetNames[0]
const worksheet = workbook.Sheets[sheetName]

const data: any[] = xlsx.utils.sheet_to_json(worksheet)

const filteredData: TaskData[] = data.map(row => {
  const VoiceOnly = row['Voice only?']?.toLowerCase() === 'yes' ? true : false
  return {
    Task: row['Tasks'],
    Instructions: row['Instructions'],
    Duration:
      row['Duration (seconds)\nThe recording will take +50% time as buffer'],
    Voice_only: VoiceOnly,
  }
})

console.log('filteredData', filteredData)

async function main() {
  proxy.level[1] = { name: 'Healthy' }
  proxy.level[2] = { name: 'Slightly Limited' }
  proxy.level[3] = { name: 'Limited' }
  proxy.level[4] = { name: 'Severely Limited' }

  proxy.sampler[1] = {
    code: '001',
    name: 'Alice Wong',
    level_id: 1,
  }
  proxy.sampler[2] = {
    code: '002',
    name: 'Bob Lee',
    level_id: 2,
  }

  //TODO make seed for aciton file
  proxy.file[1] = {
    device_id: 1,
    filename: '1-open-mouth.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '1-open-mouth.mp4',
    mimetype: 'video/mp4',
  }
  proxy.file[2] = {
    device_id: 1,
    filename: '2-close-mouth.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '2-close-mouth.mp4',
    mimetype: 'video/mp4',
  }
  proxy.file[3] = {
    device_id: 1,
    filename: '3-open-eyes.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '3-open-eyes.mp4',
    mimetype: 'video/mp4',
  }

  mkdirSync('uploads/action', { recursive: true })

  filteredData.forEach((item, i) => {
    console.log(i)
    proxy.action[i + 1] = {
      name: item.Task,
      desc: item.Instructions,
      file_id: null,
      cover_image: '',
      order: i + 1,
      voice_only: item.Voice_only,
      duration: item.Duration,
    }
  })
}
main().catch(e => console.error(e))
