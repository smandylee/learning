import { existsSync, readFileSync, writeFileSync } from 'fs'

export function saveTextFile(file: string, content: string) {
  let newContent = content.trim() + '\n'

  if (existsSync(file)) {
    let oldContent = readFileSync(file).toString()
    if (newContent === oldContent) {
      return 'no change' as const
    }
  }

  writeFileSync(file, newContent)
  return 'saved' as const
}
