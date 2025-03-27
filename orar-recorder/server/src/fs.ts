import { copyFileSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'
import { crc32 } from 'zlib'
import { File } from './proxy'

export function saveFile(file: string, content: string | object) {
  console.log('save file:', file)
  if (typeof content !== 'string') {
    content = JSON.stringify(content, null, 2)
  }
  writeFileSync(file, content.trim() + '\n')
}

export function calcFileChecksum(file: string) {
  let content = readFileSync(file)
  return crc32(content)
}

export function renameFile(row: File, dir: string, newFilename: string) {
  let src = join(dir, row.filename)
  let dest = join(dir, newFilename)
  if (src == dest) {
    return
  }
  copyFileSync(src, dest)
  row.filename = newFilename
  unlinkSync(src)
}
