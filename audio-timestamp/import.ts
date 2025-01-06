import { readdirSync, readFileSync, unlinkSync } from 'fs'

function scan_res() {
  for (let action_name of readdirSync('res')) {
    for (let sampler_name of readdirSync(`res/${action_name}`)) {
      if (sampler_name === '.DS_Store') {
        unlinkSync(`res/${action_name}/${sampler_name}`)
        continue
      }
      for (let filename of readdirSync(`res/${action_name}/${sampler_name}`)) {
        let file = `res/${action_name}/${sampler_name}/${filename}`
        if (!filename.endsWith('.mp4.txt')) {
          console.error(`Error: unknown filename: ${file}`)
          continue
        }
        let text = readFileSync(file).toString().trim()
        let parts = text.split(' ')
        if (parts.length !== 2) {
          console.error(
            `Error: expect 2 parts, but got ${parts.length}, file: ${file}`,
          )
          continue
        }
      }
    }
  }
}

scan_res()
