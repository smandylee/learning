import { randomUUID } from 'crypto'
import formidable from 'formidable'
import { mkdirSync } from 'fs'
import express from 'express'

export let uploadDir = 'uploads/sample'

mkdirSync(uploadDir, { recursive: true })

export function upload(req: express.Request): Promise<{
  fields: formidable.Fields
  files: formidable.Files
}> {
  return new Promise((resolve, reject) => {
    let form = formidable({
      uploadDir,
      filter(part) {
        return part.mimetype?.startsWith('video/') || false
      },
      filename(name, ext, part, form) {
        let extname = part.mimetype?.split('/').pop()?.split(';')[0]
        if (extname == 'x-matroska') {
          extname = 'mkv'
        }
        return randomUUID() + '.' + extname
      },
      maxFileSize: 200 * 1024 ** 2,
      maxFiles: 1,
    })
    form.parse(req, (err, fields, files) => {
      if (err) {
        reject(err)
      } else {
        resolve({ fields, files })
      }
    })
  })
}

export function toArray<T>(x: T[] | T | undefined): T[] {
  return Array.isArray(x) ? x : x ? [x] : []
}
