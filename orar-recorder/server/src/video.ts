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
where mimetype like 'video/%'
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
        row.duration = seconds
        row.resolution = resolution
      })()
    }
  } catch (error) {
    console.error()
    console.error('failed to update video stats:', error)
  } finally {
    is_running = false
  }
  setTimeout(update_video_stats, 1000)
}

setTimeout(update_video_stats)
