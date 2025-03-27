import { uploadFiles } from './api/upload-files'

export async function uploadSnapshot(dataUrl: string) {
  let res = await fetch(dataUrl)
  let blob = await res.blob()
  let files = await uploadFiles('sample', [
    new File([blob], 'snapshot.jpg', { type: 'image/jpeg' }),
  ])
  return files.files[0].id
}
