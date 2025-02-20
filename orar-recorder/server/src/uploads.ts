import { randomUUID } from 'crypto'
import express, { Request } from 'express'
import formidable from 'formidable'
import { copyFileSync, mkdirSync, renameSync, unlinkSync } from 'fs'
import { File, proxy } from './proxy'
import { getJWT } from './jwt'
import debug from 'debug'
import { HttpError } from './http.error'
import { join } from 'path'
import { values } from 'cast.ts'
import { auto_compress } from './compression'
import { update_video_stats } from './video'
import { update_image_stats } from './image'
import { mimeToExt } from 'mime-detect'
import { clearCache } from 'better-sqlite3-proxy'
import { env } from './env'

let log = debug('uploadFiles')
log.enabled = true

let router = express.Router()

export let uploadDir = 'uploads'
let apiPrefix = '/uploads'

mkdirSync(join(uploadDir, 'action'), { recursive: true })
mkdirSync(join(uploadDir, 'sample'), { recursive: true })

router.post('/:folder', (req, res) => {
  log('content-length:', req.headers['content-length'])
  let startTime = Date.now()
  let device_id: number | null
  let end = (status: number, output: object) => {
    let endTime = Date.now()
    res.status(status)
    res.json(output)
    let time_used = endTime - startTime
    proxy.log.push({
      method: 'POST',
      url: apiPrefix,
      input: '',
      output: JSON.stringify(output),
      time_used,
      device_id,
      user_agent: req.headers['user-agent'] || null,
    })
    log(`${req.params.folder} time used: ${time_used}ms`)
    if (time_used > 500) {
      // FIXME: this seems not fixing the problem, need to restart? profiling the CPU usage.
      console.log('clearCache')
      clearCache(proxy)
    }
  }
  try {
    device_id = getJWT(req).id
    let folder = values(['action', 'sample']).parse(req.params.folder)
    let form = formidable({
      uploadDir: join(uploadDir, folder),
      multiples: true,
      filter(part) {
        let mimetype = part.mimetype || ''
        return (
          mimetype.startsWith('video/') ||
          mimetype.startsWith('audio/') ||
          mimetype.startsWith('image/') ||
          false
        )
      },
      filename(name, ext, part, form) {
        let mimetype = part.mimetype || ''
        let extname = mimeToExt(mimetype)
        return randomUUID() + '.' + extname
      },
      maxFileSize: 2000 * 1024 ** 2,
      maxFiles: 1,
    })
    form.parse(req, (err, fields, files) => {
      try {
        if (err) {
          end(400, { error: String(err) })
          return
        }
        let fileList = files.file || []
        end(200, {
          files: fileList.map(file => {
            let row = {
              device_id: device_id!,
              filename: file.newFilename,
              size: file.size,
              mimetype: file.mimetype || 'application/octet-stream',
              original_filename: file.originalFilename || null,
              payload_start_time: null,
              payload_finish_time: null,
            }
            let id = proxy.file.push({
              ...row,
              compress_start_time: null,
              compress_finish_time: null,
              compressed_size: null,
              final_size: null,
              duration: null,
              resolution: null,
              sample_rate: null,
              volume: null,
            })
            return { id, ...row }
          }),
        })
        if (!env.ORIGIN.includes('localhost')) {
          setTimeout(auto_compress, 1000)
          setTimeout(update_video_stats, 1000)
        }
        setTimeout(update_image_stats, 1000)
      } catch (error) {
        end(500, { error: String(error) })
      }
    })
  } catch (error) {
    end(500, { error: String(error) })
  }
})

export function renameFile(row: File, dir: string, newFilename: string) {
  let src = join(dir, row.filename)
  let dest = join(dir, newFilename)
  copyFileSync(src, dest)
  row.filename = newFilename
  unlinkSync(src)
}

router.use(express.static(uploadDir))

let uploads = {
  router,
  apiPrefix,
  uploadDir,
}

export default uploads
