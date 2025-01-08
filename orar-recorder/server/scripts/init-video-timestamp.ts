import { startTimer } from '@beenotung/tslib/timer'
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'

async function main() {
  let jsonFile = '../res/word-reading.json'
  jsonFile = '../res/ah-length.json'
  let seedData = require(jsonFile)
  let timer = startTimer('init-video-timestamp')
  timer.setEstimateProgress(seedData.videos.length)
  for (let video of seedData.videos) {
    let { path: url, person_name, action_name } = video
    action_name = action_name.replaceAll('/', '_')
    let filename = url.split('/').pop()! + '.txt'
    let file = join('res', 'videos', action_name, person_name, filename)
    if (!existsSync(file)) {
      let dir = dirname(file)
      mkdirSync(dir, { recursive: true })
      writeFileSync(file, '')
    }
    timer.tick()
  }
  timer.end()
}
main().catch(e => console.error(e))
