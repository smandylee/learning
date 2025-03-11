import { find } from 'better-sqlite3-proxy'
import { array, object, string, url } from 'cast.ts'
import { proxy, Video } from './proxy'
import { randomUUID } from 'crypto'
import { basename, extname, join } from 'path'
import { existsSync, mkdirSync, readFileSync, statSync } from 'fs'
import { env } from './env'
import { startTimer } from '@beenotung/tslib/timer'
import { download_file } from '@beenotung/tslib/download-file'
import { scanVideoDuration } from './scan-duration'
import { rename } from 'fs/promises'
import { populateImage } from './sample-video-frame'

let parser = object({
  videos: array(
    object({
      path: string(),
      person_name: string(),
      action_name: string(),
    }),
  ),
})

function count_unique_filename(videos: { path: string }[]) {
  let filenames = videos.map(video => basename(video.path))
  let unique = new Set(filenames)
  return unique.size
}

async function main() {
  let timer = startTimer('load seed file')

  let text = readFileSync(env.SEED_FILE).toString()
  let json = JSON.parse(text)
  let seedData = parser.parse(json)
  let videos = seedData.videos
  let persons = Array.from(new Set(videos.map(video => video.person_name)))
  let actions = Array.from(new Set(videos.map(video => video.action_name)))

  let is_all_filename_unique = count_unique_filename(videos) === videos.length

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
    if (video.path.startsWith('https://') || video.path.startsWith('http://')) {
      // web url version
      let url = video.path

      let row = find(proxy.video, { url })
      if (row) {
        if (!existsSync(row.path)) {
          let tmp_file = row.path + '.tmp'
          await download_file(url, tmp_file)
          await rename(tmp_file, row.path)
        }
        check_refs(row)
        if (!row.seconds) {
          await scanVideoDuration(row)
        }
        timer.tick()
        continue
      }

      let filename = is_all_filename_unique
        ? basename(video.path)
        : randomUUID() + extname(video.path)
      let file = 'videos/' + filename
      if (!existsSync(file)) {
        let tmp_file = file + '.tmp'
        await download_file(url, tmp_file)
        await rename(tmp_file, file)
      }

      let id = proxy.video.push({
        url,
        path: file,
        original_path: file,
        person_id,
        action_id,
        size: statSync(file).size,
        seconds: null,
        width: null,
        height: null,
      })
      row = proxy.video[id]
      await scanVideoDuration(row)
    } else {
      // filesystem path version
      let original_path = video.path
      if (!existsSync(original_path)) {
        throw new Error(`file not found: ${original_path}`)
      }
      let row = find(proxy.video, { original_path })
      if (row) {
        check_refs(row)
        if (!row.seconds) {
          await scanVideoDuration(row)
        }
        timer.tick()
        continue
      }

      let id = proxy.video.push({
        url: null,
        path: original_path,
        original_path: original_path,
        person_id,
        action_id,
        size: statSync(original_path).size,
        seconds: null,
        width: null,
        height: null,
      })
      row = proxy.video[id]
      await scanVideoDuration(row)
    }
    timer.tick()
  }

  timer.next('populate images')
  timer.setEstimateProgress(proxy.image.length)
  for (let image of proxy.image) {
    if (!existsSync(image.path)) {
      await populateImage(image)
    }
    timer.tick()
  }

  timer.end()
}

main().catch(e => console.error(e))
