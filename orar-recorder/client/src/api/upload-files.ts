import { querySelector } from '../ui'
import { getToken, server_origin } from './utils'

let apiPrefix = '/uploads'

let uploadResultMessage = querySelector(
  '#uploadResultMessage',
) as HTMLDivElement

export type UploadedFile = {
  id: number
  filename: string
  size: number
  mimetype: string
}

export type UploadFilesOutput = {
  files: UploadedFile[]
}

export async function uploadFiles(
  folder: 'action' | 'sample',
  files: FileList | File[],
): Promise<UploadFilesOutput> {
  let formData = new FormData()
  for (let i = 0; i < files.length; i++) {
    formData.append('file', files[i])
  }
  let res = await fetch(server_origin + apiPrefix + '/' + folder, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'X-Device-Token': localStorage.getItem('token')!,
    },
    body: formData,
  })
  let text = await res.text()
  let json
  try {
    json = JSON.parse(text)
    uploadResultMessage.textContent = ''
  } catch (error) {
    uploadResultMessage.textContent = text
  }
  if (json.error) {
    throw json.error
  }
  return json
}

export function toUploadedFileUrl(filename: string): string {
  if (filename.startsWith('http://') || filename.startsWith('https://')) {
    return filename
  }
  return server_origin + apiPrefix + '/' + filename
}
