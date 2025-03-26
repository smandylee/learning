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

export function saveJSONFile(
  file: string,
  data: any,
  options?: { verbose?: boolean },
) {
  writeFileSync(file, JSON.stringify(data, null, 2))
  if (options?.verbose) {
    console.log('saved to file:', file)
  }
}
