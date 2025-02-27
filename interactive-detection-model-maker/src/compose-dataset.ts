import { Timer } from '@beenotung/tslib/timer'
import { mkdirSync } from 'fs'
import { join } from 'path'
import { db } from './db'
import { verboseWriteFileSync } from '@beenotung/tslib'
import { saveTextFile } from './fs'
import { proxy } from './proxy'

let dataset_dir = 'dataset'
let test_dir = join(dataset_dir, 'test')
let train_dir = join(dataset_dir, 'train')
let val_dir = join(dataset_dir, 'val')

mkdirSync(test_dir, { recursive: true })
mkdirSync(train_dir, { recursive: true })
mkdirSync(val_dir, { recursive: true })

// compose dataset in yolov8 format
export async function composeDataset(options: { timer: Timer }) {
  let { timer } = options

  timer.next('compose dataset')

  saveTextFile(
    join(dataset_dir, 'data.yaml'),
    `
train: ../train/images
val: ../valid/images
test: ../test/images

kpt_shape: [2, 3]
flip_idx: [0, 1]

nc: ${proxy.class.length}
names: ['eyes', 'head']
`,
  )
}
