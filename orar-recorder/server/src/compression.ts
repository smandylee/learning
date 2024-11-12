import { filter } from 'better-sqlite3-proxy'
import { proxy } from './proxy'
import { ProgressCli } from '@beenotung/tslib/progress-cli'
import { db, dbFile } from './db'
import { join } from 'path'
import { existsSync } from 'fs'
import { format_byte } from '@beenotung/tslib/format'
import { convertFile } from 'ffmpeg-progress'
import { rename, stat, unlink } from 'fs/promises'

let select_file = db
  .prepare<void[], number>(
    /* sql */ `
select id
from file
where mimetype like 'video/%'
  and id in (select file_id from action_sample)
  and compress_finish_time is null
`,
  )
  .pluck()

let is_running = false

export async function auto_compress() {
  if (is_running) return
  let cli = new ProgressCli({ out: process.stderr })
  try {
    is_running = true
    let file_ids = select_file.all()
    for (let file_id of file_ids) {
      let file = proxy.file[file_id]
      let inFile = join('uploads/sample', file.filename)
      if (!existsSync(inFile)) {
        continue
      }
      let filenameParts = file.filename.split('.')
      if (filenameParts.length > 1) {
        filenameParts.pop()
      }
      let outFile = join('uploads/sample', filenameParts.join('.') + '-out.mp4')
      let finalFile = join('uploads/sample', filenameParts.join('.') + '.mp4')
      cli.write(`compress video: ${file.filename} (${format_byte(file.size)})`)
      file.compress_start_time = Date.now()
      await convertFile({
        inFile,
        outFile,
        onProgress(args) {
          cli.update(
            `compress video: ${file.filename} (${format_byte(
              file.size,
            )}) ${args.currentSeconds.toFixed(1)}/${args.totalSeconds.toFixed(
              1,
            )} seconds`,
          )
        },
      })
      let newSize = (await stat(outFile)).size
      db.transaction(() => {
        file.compress_finish_time = Date.now()
        file.compressed_size = newSize
      })()
      if (finalFile == inFile) {
        await rename(outFile, inFile)
      } else {
        await rename(outFile, finalFile)
        await unlink(inFile)
        file.filename = filenameParts.join('.') + '.mp4'
      }
      cli.nextLine()
    }
  } catch (error) {
    console.error()
    console.error('failed to compress video:', error)
  } finally {
    is_running = false
  }
  setTimeout(auto_compress, 1000)
}

setTimeout(auto_compress)
