import { rmSync } from 'fs'
import { composeDataset, getObjectClass } from '../src/compose-dataset'
import { startTimer } from '@beenotung/tslib/timer'
import { env } from '../src/env'
import { execSync } from 'child_process'

async function main() {
  let object_class = getObjectClass()
  if (!object_class) {
    throw new Error('No object class found')
  }

  let timer = startTimer('clear dataset directory')

  rmSync('dataset', { recursive: true, force: true })

  await composeDataset({
    timer,
    task: env.YOLO_TASK as 'pose',
    object_class,
  })

  timer.end()

  execSync('./scripts/count-dataset.sh', { stdio: 'inherit' })
  execSync('./scripts/archive-dataset.sh', { stdio: 'inherit' })
  execSync('./scripts/count-dataset.sh', { stdio: 'inherit' })
}

main().catch(e => console.error(e))
