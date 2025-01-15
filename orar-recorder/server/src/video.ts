import { scanVideo } from 'ffmpeg-progress'
import { db } from './db'
import { proxy } from './proxy'
import { join } from 'path'
import { existsSync } from 'fs'

let select_file = db
  .prepare<void[], number>(
    /* sql */ `
select id
from file
where (mimetype like 'video/%' or mimetype like 'audio/%')
  and duration is null
`,
  )
  .pluck()

let is_running = false

export async function update_video_stats() {
  if (is_running) return
  try {
    is_running = true
    let file_ids = select_file.all()
    for (let file_id of file_ids) {
      let row = proxy.file[file_id]
      let file = join('uploads/sample', row.filename)
      if (!existsSync(file)) continue
      let { seconds, resolution } = await scanVideo(file)
      db.transaction(() => {
        if (seconds) {
          row.duration = seconds
        }
        if (resolution) {
          row.resolution = resolution
        }
      })()
    }
    is_running = false
    setTimeout(update_video_stats, 1000)
  } catch (error) {
    console.error()
    console.error('failed to update video stats:', error)
    is_running = false
  }
}

setTimeout(update_video_stats)
