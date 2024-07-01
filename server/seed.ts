import { mkdirSync } from 'fs'
import { proxy } from './src/proxy'

async function main() {
  proxy.level[1] = { name: 'Healthy' }
  proxy.level[2] = { name: 'Slightly Limited' }
  proxy.level[3] = { name: 'Limited' }
  proxy.level[4] = { name: 'Severely Limited' }

  proxy.sampler[1] = {
    code: '001',
    name: 'Alice Wong',
    level_id: 1,
  }
  proxy.sampler[2] = {
    code: '002',
    name: 'Bob Lee',
    level_id: 2,
  }

  mkdirSync('uploads/action', { recursive: true })

  proxy.action[1] = {
    name: 'open mouth',
    desc: 'open your month gentally',
    video_file: 'action/1-open-mouth.mp4',
    cover_image: '',
    order: 1,
  }
  proxy.action[2] = {
    name: 'close mouth',
    desc: 'close your month gentally',
    video_file: 'action/2-close-mouth.mp4',
    cover_image: '',
    order: 2,
  }
  proxy.action[3] = {
    name: 'open eyes',
    desc: 'open your eyes gentally',
    video_file: 'action/3-open-eyes.mp4',
    cover_image: '',
    order: 3,
  }
}
main().catch(e => console.error(e))
