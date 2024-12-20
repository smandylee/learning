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
  let videos = seedData.videos
  let persons = Array.from(new Set(videos.map(video => video.person_name)))
  let actions = Array.from(new Set(videos.map(video => video.action_name)))

  timer.next('seed persons')
  timer.setEstimateProgress(persons.length)
  for (let name of persons) {
    find(proxy.person, { name }) ||
      proxy.person.push({ name, group_type: null })
    timer.tick()
  }

  timer.next('seed actions')
  timer.setEstimateProgress(actions.length)
  for (let name of actions) {
    find(proxy.action, { name }) || proxy.action.push({ name })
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
        path: file,
        person_id,
        action_id,
        seconds: null,
      })
    } else {
      // filesystem path version
      let path = video.path
      let row = find(proxy.video, { path })
      if (row) {
        check_refs(row)
        timer.tick()
        continue
      }

      proxy.video.push({
        url: null,
        path,
        person_id,
        action_id,
        seconds: null,
      })
    }
    timer.tick()
  }

  timer.next('scan videos duration')
  let videoRows = filter(proxy.video, { seconds: null })
  timer.setEstimateProgress(videoRows.length)
  for (let video of videoRows) {
    let inFile = video.path
    let result = await scanVideo(inFile)

    if (!result.seconds) {
      // convert from mkv to mp4
      let outFile = 'videos/' + randomUUID() + '.mp4'
      await convertFile({
        inFile,
        outFile,
      })
      video.path = outFile
      result = await scanVideo(outFile)
    }

    video.seconds = result.seconds
    timer.tick()
  }

  timer.end()
}

main().catch(e => console.error(e))
