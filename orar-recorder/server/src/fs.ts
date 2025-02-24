import { writeFileSync } from 'fs'

export function saveFile(file: string, content: string) {
  console.log('save file:', file)
  writeFileSync(file, content.trim() + '\n')
}
