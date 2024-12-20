import { find, filter } from 'better-sqlite3-proxy'
import { array, object, string } from 'cast.ts'
import { proxy, Video } from './proxy'
import { randomUUID } from 'crypto'
import { extname } from 'path'
import { mkdirSync, readFileSync } from 'fs'
import { env } from './env'
import { startTimer } from '@beenotung/tslib/timer'
import { download_file } from '@beenotung/tslib/download-file'
import { convertFile, scanVideo } from 'ffmpeg-progress'

let parser = object({
  persons: array(object({ name: string() })),
  actions: array(object({ name: string() })),
  videos: array(
    object({
      path: string(),
      person_name: string(),
      action_name: string(),
    }),
  ),
})

async function main() {
  let timer = startTimer('load seed file')

  let text = readFileSync(env.SEED_FILE).toString()
  let json = JSON.parse(text)
  let seedData = parser.parse(json)

  timer.next('seed persons')
  timer.setEstimateProgress(seedData.persons.length)
  for (let person of seedData.persons) {
    find(proxy.person, { name: person.name }) ||
      proxy.person.push({ name: person.name, group: null })
    timer.tick()
  }

  timer.next('seed actions')
  timer.setEstimateProgress(seedData.actions.length)
  for (let action of seedData.actions) {
    find(proxy.action, { name: action.name }) ||
      proxy.action.push({ name: action.name })
    timer.tick()
  }

  timer.next('seed videos')
  timer.setEstimateProgress(seedData.videos.length)
  mkdirSync('videos', { recursive: true })
  for (let video of seedData.videos) {
    let path = video.path

    let action_id = find(proxy.action, { name: video.action_name })!.id!
    let person_id = find(proxy.person, { name: video.person_name })!.id!

    function check_refs(row: Video) {
      if (row.action_id != action_id) {
        row.action_id = action_id
      }
      if (row.person_id != person_id) {
        row.person_id = person_id
      }
    }

    // load videos from web server / local file system
    if (path.startsWith('https://') || path.startsWith('http://')) {
      // web url version
      let url = path

      let row = find(proxy.video, { url })
      if (row) {
        check_refs(row)
        timer.tick()
        continue
      }

      let file = 'videos/' + randomUUID() + extname(path)
      await download_file(url, file)

      proxy.video.push({
        url,
        filename: file,
        person_id,
        action_id,
        duration: null,
      })
    } else {
      // filesystem path version
      let filename = video.path
      let row = find(proxy.video, { filename })
      if (row) {
        check_refs(row)
        timer.tick()
        continue
      }

      proxy.video.push({
        url: null,
        filename,
        person_id,
        action_id,
        duration: null,
      })
    }
    timer.tick()
  }

  timer.next('scan video durations')
  let videos = filter(proxy.video, { duration: null })
  timer.setEstimateProgress(videos.length)
  for (let video of videos) {
    let result = await scanVideo(video.filename)

    if (!result.seconds) {
      // convert from mkv to mp4
      let outFile = 'videos/' + randomUUID() + '.mp4'
      await convertFile({
        inFile: video.filename,
        outFile,
      })
      video.filename = outFile
      result = await scanVideo(video.filename)
    }

    video.duration = result.seconds
    timer.tick()
  }

  timer.end()
}

main().catch(e => console.error(e))
