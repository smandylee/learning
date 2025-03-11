import { createHash } from 'crypto'
import { saveJSONFile } from '../src/fs'
import { proxy } from '../src/proxy'
import { existsSync, readFileSync, statSync } from 'fs'
import { startTimer } from '@beenotung/tslib/timer'

let timer = startTimer('scan video list')
timer.setEstimateProgress(proxy.video.length)

export type VideoExport = (typeof videos)[number]

let videos = proxy.video
  .map(video => {
    let file = video.path
    let exists = existsSync(file)
    let hash = exists
      ? createHash('sha256').update(readFileSync(file)).digest('hex')
      : null
    timer.tick()
    return {
      url: video.url,
      seconds: video.seconds,
      size: video.size ?? (exists ? statSync(file).size : null),
      width: video.width,
      height: video.height,
      hash,
    }
  })
  .filter(video => !(video.url == null && video.size == null))

timer.end()

saveJSONFile('res/videos.json', videos, { verbose: true })
