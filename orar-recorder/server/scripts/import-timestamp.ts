import { readdirSync, readFileSync, unlinkSync } from 'fs'
import { proxy } from '../src/proxy'
import { find } from 'better-sqlite3-proxy'

// e.g. res/videos/(Word reading) 花/014 (unknown)/15ed2c94-14da-4a07-b05a-8ba49c272c34.mp4.txt

function scan_actions() {
  let actions_dir = 'res/videos'

  for (let action_name of readdirSync(actions_dir)) {
    // e.g. res/videos/(Word reading) 花
    let samplers_dir = `${actions_dir}/${action_name}`

    for (let sampler_name of readdirSync(samplers_dir)) {
      // e.g. res/videos/(Word reading) 花/014 (unknown)
      let videos_dir = `${samplers_dir}/${sampler_name}`

      for (let filename of readdirSync(videos_dir)) {
        // e.g. res/videos/(Word reading) 花/014 (unknown)/15ed2c94-14da-4a07-b05a-8ba49c272c34.mp4.txt
        let file = `${videos_dir}/${filename}`

        if (filename === 'output_segments' || filename.endsWith('.mp4')) {
          continue
        }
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
        let start_time = parseFloat(parts[0])
        let end_time = parseFloat(parts[1])
        let duration = end_time - start_time
        if (!duration) {
          console.error(`Error: duration is 0, file: ${file}`)
          continue
        }

        let row = find(proxy.file, {
          filename: filename.replace(/\.mp4\.txt$/, '.mp4'),
        })
        if (!row) {
          console.error(`Error: file not found in database, file: ${file}`)
          continue
        }

        if (row.payload_start_time != start_time) {
          row.payload_start_time = start_time
        }
        if (row.payload_finish_time != end_time) {
          row.payload_finish_time = end_time
        }
      }
    }
  }
}

scan_actions()
