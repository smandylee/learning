import { startTimer } from '@beenotung/tslib/timer'
import { mkdirSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'

async function main() {
  let seedData = require('../res/word-reading.json')
  let timer = startTimer('download-video')
  timer.setEstimateProgress(seedData.videos.length)
  for (let video of seedData.videos) {
    let { path: url, person_name, action_name } = video
    let filename = url.split('/').pop()!
    let file = join('res', 'videos', action_name, person_name, filename)
    let dir = dirname(file)
    mkdirSync(dir, { recursive: true })
    let response = await fetch(url)
    let blob = await response.blob()
    let arrayBuffer = await blob.arrayBuffer()
    let buffer = Buffer.from(arrayBuffer)
    writeFileSync(file, buffer)
    timer.tick()
  }
  timer.end()
}
main().catch(e => console.error(e))
