import { existsSync, statSync } from 'fs'
import { rename } from 'fs/promises'
import { download_file } from '@beenotung/tslib/download-file'
import { fetch_with_retry } from '@beenotung/tslib/fetch'

export async function fetch_video_size(url: string) {
  let res = await fetch_with_retry(url, { method: 'HEAD' })
  return +res.headers.get('content-length')! || null
}

export async function download_video(url: string, file: string) {
  if (existsSync(file)) {
    let local_size = statSync(file).size
    let remote_size = await fetch_video_size(url)
    if (local_size == remote_size) {
      return
    }
  }
  let tmp_file = file + '.tmp'
  await download_file(url, tmp_file)
  await rename(tmp_file, file)
}
