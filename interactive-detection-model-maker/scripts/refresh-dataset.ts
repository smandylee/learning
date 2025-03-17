import { startTimer } from '@beenotung/tslib/timer'
import { rmSync } from 'fs'
import { composeDataset, getObjectClass } from '../src/compose-dataset'
import { env } from '../src/env'

async function main() {
  let timer = startTimer('clear dataset')
  rmSync('dataset', { recursive: true, force: true })
  let object_class = getObjectClass()
  if (!object_class) {
    throw new Error('object_class not found')
  }
  await composeDataset({ timer, object_class, task: env.YOLO_TASK as 'pose' })
  timer.end()
}
main().catch(e => console.error(e))
