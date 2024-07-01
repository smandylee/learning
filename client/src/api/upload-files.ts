import { getToken, server_origin } from './utils'

let apiPrefix = '/uploads/sample'

export type UploadFile = {
  id: number
  filename: string
  size: number
  mimetype: string
}

export type UploadFilesOutput = {
  files: UploadFile[]
}

export async function uploadFiles(
  files: FileList | File[],
): Promise<UploadFilesOutput> {
  let formData = new FormData()
  for (let i = 0; i < files.length; i++) {
    formData.append('file', files[i])
  }
  let res = await fetch(server_origin + apiPrefix, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'X-Device-Id': localStorage.getItem('device_id_v2')!,
    },
    body: formData,
  })
  let json = await res.json()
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
