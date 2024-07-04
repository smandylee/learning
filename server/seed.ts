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

  //TODO make seed for aciton file
  proxy.file[1] = {
    device_id: 1,
    filename: '1-open-mouth.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '1-open-mouth.mp4',
    mimetype: 'video/mp4',
  }
  proxy.file[2] = {
    device_id: 1,
    filename: '2-close-mouth.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '2-close-mouth.mp4',
    mimetype: 'video/mp4',
  }
  proxy.file[3] = {
    device_id: 1,
    filename: '3-open-eyes.mp4',
    size: 1024 * 1024 * 10,
    original_filename: '3-open-eyes.mp4',
    mimetype: 'video/mp4',
  }

  mkdirSync('uploads/action', { recursive: true })

  proxy.action[1] = {
    name: 'open mouth',
    desc: 'open your month gentally',
    file_id: 1,
    cover_image: '',
    order: 1,
    voice_only: false,
  }
  proxy.action[2] = {
    name: 'close mouth',
    desc: 'close your month gentally',
    file_id: 2,
    cover_image: '',
    order: 2,
    voice_only: false,
  }
  proxy.action[3] = {
    name: 'open eyes',
    desc: 'open your eyes gentally',
    file_id: 3,
    cover_image: '',
    order: 3,
    voice_only: true,
  }
}
main().catch(e => console.error(e))
