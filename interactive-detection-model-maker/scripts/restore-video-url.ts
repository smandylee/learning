import { readJsonFileSync } from '@beenotung/tslib/fs'
import { VideoExport } from './export-video-list'
import { filter } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { existsSync, readFileSync } from 'fs'
import { createHash } from 'crypto'

let videos: VideoExport[] = readJsonFileSync('res/videos.json')

filter(proxy.video, { url: null }).forEach(videoRow => {
  if (!existsSync(videoRow.path)) {
    console.log('video file not exist, video id:', videoRow.id)
    return
  }
  let hash = createHash('sha256')
    .update(readFileSync(videoRow.path))
    .digest('hex')
  let video = videos.find(video => video.hash == hash)
  if (!video) {
    console.log('video not matched by hash, video id:', videoRow.id)
    return
  }
  videoRow.url = video.url
})
