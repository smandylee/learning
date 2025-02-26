import { join } from 'path'
import { proxy } from './proxy'
import { existsSync, unlinkSync } from 'fs'

export function deleteSnapshot(file_id: number) {
  let file = join('uploads/sample', proxy.file[file_id].filename)
  if (existsSync(file)) {
    unlinkSync(file)
  }
  delete proxy.file[file_id]
}
