import { writeFileSync } from 'fs'

export function saveFile(file: string, content: string | object) {
  console.log('save file:', file)
  if (typeof content !== 'string') {
    content = JSON.stringify(content, null, 2)
  }
  writeFileSync(file, content.trim() + '\n')
}
