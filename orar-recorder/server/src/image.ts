import { scanVideo } from 'ffmpeg-progress'
import { db } from './db'
import { join } from 'path'
import { proxy } from './proxy'
import { existsSync } from 'fs'

let select_file = db
  .prepare<void[], number>(
    /* sql */ `
select id
from file
where mimetype like 'image/%'
  and resolution is null
`,
  )
  .pluck()

let is_running = false

export async function update_image_stats() {
  if (is_running) return
  try {
    let file_ids = select_file.all()
    if (file_ids.length === 0) return
    is_running = true
    for (let file_id of file_ids) {
      let row = proxy.file[file_id]
      let file = join('uploads/sample', row.filename)
      if (!existsSync(file)) {
        /* being renamed just now, try again later */
        continue
      }
      let { resolution } = await scanVideo(file)
      if (resolution) {
        row.resolution = resolution
      } else {
        console.error(`failed to get resolution, file:`, file)
      }
    }
    setTimeout(update_image_stats, 1000)
  } catch (error) {
    console.error()
    console.error('failed to update image stats:', error)
  }
  is_running = false
}

setTimeout(update_image_stats)
