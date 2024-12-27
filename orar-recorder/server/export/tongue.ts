import { mkdirSync, writeFileSync } from 'fs'
import { exportVideos, SeedData } from './common'
import { find } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { dirname } from 'path'

let seedData: SeedData = {
  videos: [],
}

// export videos
function export_action(action_name: string) {
  let action = find(proxy.action, { name: action_name })!
  seedData.videos.push(...exportVideos({ action_id: action.id! }))
}
export_action('Tongue Up')
export_action('Tongue Down')

let file = './res/tongue.json'
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, JSON.stringify(seedData, null, 2))
