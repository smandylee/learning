import { filter } from 'better-sqlite3-proxy'
import { proxy } from './proxy'
import { ProgressCli } from '@beenotung/tslib/progress-cli'
import { db, dbFile } from './db'
import { extname, join } from 'path'
import { existsSync, statSync } from 'fs'
import { format_byte } from '@beenotung/tslib/format'
import { convertFile, estimateOutSize } from 'ffmpeg-progress'
import { rename, stat, unlink } from 'fs/promises'
import { env } from './env'

let select_file = db
  .prepare<void[], number>(
    /* sql */ `
select id
from file
where (mimetype like 'video/%' or mimetype like 'audio/%')
  and id in (select file_id from action_sample)
  and compress_finish_time is null
`,
  )
  .pluck()

let is_running = false

export async function auto_compress() {
  // if (env.NODE_ENV === 'development') return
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
      let outExt = file.mimetype.startsWith('video/')
        ? '.mp4'
        : extname(file.filename)
      let outFile = join(
        'uploads/sample',
        filenameParts.join('.') + '-out' + outExt,
      )
      let finalFile = join('uploads/sample', filenameParts.join('.') + outExt)
      let inSize = statSync(inFile).size
      if (file.size != inSize) {
        file.size = inSize
      }
      let msg = `compress video: ${file.filename} (${format_byte(inSize)})`
      let estimatedOutSize = 0
      cli.write(msg)
      file.compress_start_time = Date.now()
      let aborted = false
      await convertFile({
        inFile,
        outFile,
        onProgress(args) {
          let current = args.currentSeconds.toFixed(1)
          let total = args.totalSeconds.toFixed(1)
          if (!args.totalSeconds) {
            cli.update(`${msg} ${current}/${total} seconds`)
            return
          }
          let currentOutSize = statSync(outFile).size
          estimatedOutSize = estimateOutSize({
            inSize,
            currentOutSize,
            currentSeconds: args.currentSeconds,
            totalSeconds: args.totalSeconds,
          })
          let rate = estimatedOutSize / inSize
          let progress = (args.currentSeconds / args.totalSeconds) * 100
          cli.update(
            `${msg} ${current}/${total} seconds (${progress.toFixed(1)}%), estimated into ${format_byte(estimatedOutSize)} (${rate.toFixed(1)}x)`,
          )
          if (currentOutSize > inSize || (progress >= 0.1 && rate > 1)) {
            aborted = true
            args.abort()
          }
        },
      }).catch(error => {
        if (aborted && String(error).includes('SIGKILL')) {
          return
        }
        throw error
      })
      let outSize = (await stat(outFile)).size
      if (!aborted) {
        let rate = outSize / inSize
        cli.update(
          `${msg} compressed to ${format_byte(outSize)} (${rate.toFixed(1)}x)`,
        )
      } else {
        let rate = estimatedOutSize / inSize
        cli.update(`${msg} aborted (${rate.toFixed(1)}x)`)
      }
      db.transaction(() => {
        file.compress_finish_time = Date.now()
        file.compressed_size = outSize
        file.final_size = aborted ? inSize : outSize
      })()
      if (aborted) {
        await unlink(outFile)
      } else if (finalFile == inFile) {
        await rename(outFile, inFile)
      } else {
        await rename(outFile, finalFile)
        await unlink(inFile)
        file.filename = filenameParts.join('.') + outExt
      }
      cli.nextLine()
    }
    setTimeout(auto_compress, 1000)
  } catch (error) {
    console.error()
    console.error('failed to compress video:', error)
  } finally {
    is_running = false
  }
}

if (!env.ORIGIN.includes('localhost')) {
  setTimeout(auto_compress)
}
