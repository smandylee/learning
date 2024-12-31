import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { convertFile, scanVideo } from 'ffmpeg-progress'
import { proxy, Video } from './proxy'
import { randomUUID } from 'crypto'
import { unlinkSync } from 'fs'

let select_video_id = db
  .prepare<void[], number>(
    /* sql */ `
select id
from video
where seconds is null
`,
  )
  .pluck()

export async function scanDuration(options: { timer: Timer }) {
  let { timer } = options

  timer.next('scan duration')

  let ids = select_video_id.all()
  timer.setEstimateProgress(ids.length)
  for (let id of ids) {
    let video = proxy.video[id]
    await scanVideoDuration(video)
    timer.tick()
  }
}

export async function scanVideoDuration(video: Video) {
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
    unlinkSync(inFile)
    result = await scanVideo(outFile)
  }

  video.seconds = result.seconds
}
