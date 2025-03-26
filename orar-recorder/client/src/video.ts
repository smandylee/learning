import { uploadFiles } from './api/upload-files'

export async function captureVideoFrame(input: {
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  timestamp: number
}) {
  let { video, canvas, context, timestamp } = input
  return new Promise<Blob>((resolve, reject) => {
    video.onseeked = () => {
      video.onseeked = null
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(blob => {
        if (!blob) {
          reject(new Error('image/jpeg is not supported'))
        } else {
          resolve(blob)
        }
      }, 'image/jpeg')
    }
    video.playbackRate = 0.25
    video.currentTime = timestamp
  })
}

export async function uploadSnapshot(blob: Blob) {
  let files = await uploadFiles('sample', [
    new File([blob], 'snapshot.jpg', { type: 'image/jpeg' }),
  ])
  return files.files[0].id
}
