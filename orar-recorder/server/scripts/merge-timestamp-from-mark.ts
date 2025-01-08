import { readdirSync, readFileSync, writeFileSync } from 'fs'
import { basename, join } from 'path'
import { SeedData } from '../export/common'

let mark_dir = 'res/泳衣_txt'
mark_dir = 'res/ah-audio-txt'

let jsonFile = '../res/ah-length.json'
let seedData = require(jsonFile) as SeedData

readdirSync(mark_dir).forEach(filename => {
  let file = join(mark_dir, filename)
  let text = readFileSync(file).toString().trim()
  let parts = text.split(' ')
  if (parts.length !== 2) {
    console.error(
      `Error: expect 2 parts, but got ${parts.length}, file: ${file}`,
    )
    return
  }
  let mark_start_time = +parts[0]
  let mark_end_time = +parts[1]
  let person_id = filename.split(' ')[0]
  if (!+person_id) {
    console.error(
      `Error: expect person_id, but got ${person_id}, file: ${file}`,
    )
    return
  }
  let video = seedData.videos
    .filter(video => video.person_name.split(' ')[0] == person_id)
    .pop()
  if (!video) {
    console.error(`Error: video not found, file: ${file}`)
    return
  }
  let action_name = video.action_name.replaceAll('/', '_')
  let action_dir = `res/videos/${action_name}`
  let persons = readdirSync(action_dir)
  let person = persons.find(person => person.startsWith(person_id))
  if (!person) {
    console.error(`Error: person not found, file: ${file}`)
    return
  }
  let person_dir = join(action_dir, person)
  let video_filename = basename(video.path) + '.txt'
  let video_file = join(person_dir, video_filename)
  let old_text = readFileSync(video_file).toString().trim()
  let times = old_text.split(' ').map(part => +part)

  let jerry_start_time = times
    .map(time => ({ time, diff: Math.abs(time - mark_start_time) }))
    .sort((a, b) => a.diff - b.diff)[0].time
  let jerry_end_time = times
    .map(time => ({ time, diff: Math.abs(time - mark_end_time) }))
    .sort((a, b) => a.diff - b.diff)[0].time

  let start_time = is_near(jerry_start_time, mark_start_time)
    ? jerry_start_time
    : mark_start_time
  let end_time = is_near(jerry_end_time, mark_end_time)
    ? jerry_end_time
    : mark_end_time

  let new_text = `${start_time} ${end_time}`
  if (new_text != old_text) {
    writeFileSync(video_file, new_text)
    console.log('updated:', video_file)
  } else {
    // console.log('skip:', video_file)
  }
})

function is_near(a: number, b: number) {
  return Math.abs(a - b) <= 0.1
}
