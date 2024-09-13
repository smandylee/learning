import { later } from '@beenotung/tslib/async/wait'
import { uploadFiles } from './api/upload-files'
import { VideoRow, videoStoragePromise } from './storage'
import { submitActionSample } from './api/action'
import { querySelector } from './ui'
import { formatError } from './format'
import { submitError } from './error'

let uploadMessage = querySelector('#uploadMessage') as HTMLButtonElement

let upload_buffer_size = 0

function renderUploadMessage() {
  if (upload_buffer_size) {
    uploadMessage.textContent = `Uploading ${upload_buffer_size} videos...`
  } else {
    uploadMessage.textContent = `Uploaded all videos.`
    setTimeout(() => {
      if (upload_buffer_size == 0) {
        uploadMessage.textContent = ''
      }
    }, 3000)
  }
}

export async function uploadVideoRow(
  videoRow: VideoRow,
  callbacks: {
    update_status?: (message: string) => void
  },
) {
  upload_buffer_size++
  renderUploadMessage()

  let blob = videoRow.video_blob
  let ext = blob.type.split(';')[0].split('/')[1]
  if (ext == 'x-matroska') {
    ext = 'mkv'
  }
  let filename = 'record.' + ext
  let file = new File([blob], filename, {
    type: blob.type,
    lastModified: Date.now(),
  })

  let file_id: number | null = null
  for (;;) {
    try {
      callbacks.update_status?.(`Uploading video #${videoRow.id}...`)
      let uploadFilesResult = await uploadFiles('sample', [file])
      file_id = uploadFilesResult.files[0].id
      break
    } catch (error) {
      uploadMessage.textContent = String(error)
      submitError(error as Error)
      let isMissingVideo = String(error).includes('allowEmptyFiles')
      if (isMissingVideo) {
        callbacks.update_status?.(formatError(error))
        await later(3000)
        break
      }
      callbacks.update_status?.(
        formatError(error) + ' (Will retry after 3 seconds)',
      )
      await later(3000)
    }
  }

  for (; file_id; ) {
    try {
      callbacks.update_status?.(`Submitting sample #${videoRow.id}...`)
      await submitActionSample({
        body: {
          action_id: videoRow.action_id,
          file_id,
          sampler_code: videoRow.sampler_code,
        },
      })
      callbacks.update_status?.(`Submitted sample #${videoRow.id}...`)
      break
    } catch (error) {
      callbacks.update_status?.(
        formatError(error) + ' (Will retry after 3 seconds)',
      )
      uploadMessage.textContent = String(error)
      submitError(error as Error)
      await later(3000)
    }
  }

  upload_buffer_size--
  renderUploadMessage()
}

async function flushVideoRows() {
  let videoStorage = await videoStoragePromise
  let videoKeys = await videoStorage.getAllVideoKeys()

  if (videoKeys.length == 0) {
    return
  }

  upload_buffer_size += videoKeys.length
  renderUploadMessage()

  for (let videoKey of videoKeys) {
    let videoRow = await videoStorage.getVideo(videoKey)
    await uploadVideoRow(videoRow, {
      update_status(message) {
        console.log(message)
      },
    })
    await videoStorage.delVideo(videoKey)

    upload_buffer_size--
    renderUploadMessage()
  }
}

setTimeout(flushVideoRows)
