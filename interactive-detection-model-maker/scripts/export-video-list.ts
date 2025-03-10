import { proxy } from '../src/proxy'
import { existsSync, statSync, writeFileSync } from 'fs'

let videos = proxy.video
  .map(video => {
    let file = video.path
    return {
      url: video.url,
      seconds: video.seconds,
      size: existsSync(file) ? statSync(file).size : null,
    }
  })
  .filter(video => !(video.url == null && video.size == null))

writeFileSync('res/videos.json', JSON.stringify(videos, null, 2))
