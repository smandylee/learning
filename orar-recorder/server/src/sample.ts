import { existsSync, mkdirSync, renameSync } from 'fs'
import { File } from './proxy'
import { extname, join } from 'path'
import { env } from './env'
import { TaskQueue } from '@beenotung/tslib/task/task-queue'
import { download_file } from '@beenotung/tslib/download-file'
import { convertFile } from 'ffmpeg-progress'

let downloadFileQueue = new TaskQueue()

export let videosDir = 'public/videos'

if (!existsSync(videosDir)) {
  mkdirSync(videosDir)
}

export async function getVideoPath(fileRow: File) {
  let filename = fileRow.filename
  let publicFilePath = join(videosDir, filename)
  let localFilePath = join('uploads/sample', filename)
  if (existsSync(localFilePath)) {
    return `/uploads/sample/${filename}`
  }
  if (env.NODE_ENV === 'development' && !existsSync(publicFilePath)) {
    // download video
    let url = `${env.REMOTE_ORIGIN}/uploads/sample/${filename}`
    let tmpFile = publicFilePath + '.tmp'
    console.log()
    await downloadFileQueue.runTask(() =>
      download_file(url, tmpFile, progress => {
        process.stdout.write(
          `\r  download video ${filename}: ${((progress.current / progress.total!) * 100).toFixed(2)}%`,
        )
      })
        .then(() => {
          renameSync(tmpFile, publicFilePath)
        })
        .catch((res: Response) => {
          throw new Error(
            `Failed to download file: ${url}, status: ${res.status}`,
          )
        }),
    )
    console.log()
  }
  let ext = extname(filename)
  if (ext !== '.mp4') {
    // convert mov to mp4
    console.log()
    console.log('converting:', publicFilePath)
    let src = publicFilePath
    let dest = publicFilePath.replace(ext, '.mp4')
    await convertFile({ inFile: src, outFile: dest })
    console.log('converted:', dest)
    filename = filename.replace(ext, '.mp4')
    fileRow.filename = filename
  }
  // return filename
  return `/videos/${filename}`
}
