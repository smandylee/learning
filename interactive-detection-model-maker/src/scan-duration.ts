import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { convertFile, scanVideo } from 'ffmpeg-progress'
import { proxy, Video } from './proxy'
import { randomUUID } from 'crypto'
import { existsSync, unlinkSync } from 'fs'
import { populateVideo } from './sample-video-frame'

let select_video_id = db
  .prepare<void[], number>(
    /* sql */ `
select id
from video
where seconds is null
   or width is null
   or height is null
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

  if (!existsSync(inFile)) {
    await populateVideo(video)
  }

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

  let { width, height } = parseResolution(result.resolution || 'null')

  video.width = width
  video.height = height
}

function parseResolution(resolution: string) {
  let parts = resolution.split('x')
  let width = +parts[0]
  let height = +parts[1]
  if (!width || !height) {
    throw new Error(`invalid resolution: "${resolution}"`)
  }
  return {
    width,
    height,
  }
}
