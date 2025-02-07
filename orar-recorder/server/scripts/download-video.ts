import { startTimer } from '@beenotung/tslib/timer'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'fs'
import { dirname, join } from 'path'
import { SeedData } from '../export/common'
import { int } from 'cast.ts'

let sizeParser = int({ min: 1 })

async function getSize(url: string) {
  let res = await fetch(url, { method: 'HEAD' })
  if (!res.ok) throw new Error(`HTTP Error ${res.statusText || res.status}`)
  let length = res.headers.get('Content-Length')
  let size = sizeParser.parse(length)
  return size
}

async function getContent(url: string) {
  let res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP Error ${res.statusText || res.status}, url: ${url}`)
  let buffer = await res.arrayBuffer()
  return Buffer.from(buffer)
}

// filename -> files
let existingFileList: Record<string, string[] | undefined> = {}

mkdirSync('res/videos', { recursive: true })

// e.g. "res/videos/action_name/person_name/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.mp4"
for (let action_name of readdirSync('res/videos')) {
  for (let person_name of readdirSync(join('res/videos', action_name))) {
    for (let filename of readdirSync(
      join('res/videos', action_name, person_name),
    )) {
      let file = join('res/videos', action_name, person_name, filename)
      existingFileList[filename] ??= []
      existingFileList[filename].push(file)
    }
  }
}

async function findExistingFile(
  filename: string,
  url: string,
): Promise<string | null> {
  let existingFiles = existingFileList[filename]
  if (!existingFiles) {
    return null
  }
  let remoteSize = await getSize(url)
  for (let existingFile of existingFiles) {
    let localSize = statSync(existingFile).size
    if (localSize == remoteSize) {
      return existingFile
    }
  }
  return null
}

async function main() {
  let jsonFile = '../res/word-reading.json'
  //jsonFile = '../res/ah-length.json'
  //jsonFile = '../res/throat.json'
  //jsonFile = '../res/ddk.json'
  let seedData = require(jsonFile) as SeedData
  let timer = startTimer('download-video')
  timer.setEstimateProgress(seedData.videos.length)
  for (let video of seedData.videos) {
    let { path: url, person_name, action_name } = video
    action_name = action_name.replaceAll('/', '_')
    let filename = url.split('/').pop()!
    let file = join('res', 'videos', action_name, person_name, filename)
    let dir = dirname(file)
    mkdirSync(dir, { recursive: true })
    let existingFile = await findExistingFile(filename, url)
    if (existingFile) {
      copyFileSync(existingFile, file)
      let existingFileTimestamp = existingFile + '.txt'
      if (existsSync(existingFileTimestamp)) {
        let destTimestamp = file + '.txt'
        copyFileSync(existingFileTimestamp, destTimestamp)
      }
      timer.tick()
      continue
    }
    let buffer = await getContent(url)
    writeFileSync(file, buffer)
    timer.tick()
  }
  timer.end()
}
main().catch(e => console.error(e))
