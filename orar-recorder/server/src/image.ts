import { scanVideo } from 'ffmpeg-progress'
import { db } from './db'
import { join } from 'path'
import { proxy } from './proxy'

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
    is_running = true
    let file_ids = select_file.all()
    for (let file_id of file_ids) {
      let row = proxy.file[file_id]
      let file = join('uploads/sample', row.filename)
      let { resolution } = await scanVideo(file)
      if (!resolution) {
        throw `failed to get resolution, file: ${file}`
      }
      row.resolution = resolution
    }
  } catch (error) {
    console.error()
    console.error('failed to update image stats:', error)
  }
  is_running = false
}

setTimeout(update_image_stats)
