import { Timer } from '@beenotung/tslib/timer'
import { mkdirSync } from 'fs'
import { join } from 'path'
import { db } from './db'
import { verboseWriteFileSync } from '@beenotung/tslib'
import { saveTextFile } from './fs'
import { proxy } from './proxy'
import { env } from './env'
import { count, filter } from 'better-sqlite3-proxy'

let dataset_dir = 'dataset'
let test_dir = join(dataset_dir, 'test')
let train_dir = join(dataset_dir, 'train')
let val_dir = join(dataset_dir, 'val')

mkdirSync(test_dir, { recursive: true })
mkdirSync(train_dir, { recursive: true })
mkdirSync(val_dir, { recursive: true })

let count_keypoint = db
  .prepare<void[], number>(
    /* sql */ `
select count(\`index\`)
from keypoint_template
group by class_id
`,
  )
  .pluck()

// compose dataset in yolov8 format
export async function composeDataset(options: { timer: Timer }) {
  let { timer } = options

  timer.next('compose dataset')

  // data.yaml
  {
    let object_class = getObjectClass()

    let keypoints = object_class.keypoints
      .slice()
      .sort((a, b) => a.index - b.index)

    // kpt_shape: [number of keypoints, number of dims (2 for x,y or 3 for x,y,visible)]
    let num_keypoints = keypoints.length
    let num_dims = env.ANNOTATE_VISIBILITY ? 3 : 2

    let class_name = object_class.class.class_name

    /**
     * flip_idx: array of index starting from 0
     * if the keypoint should not be flipped, set it to the same index
     *
     * Example:
     *   0: nose      (no flip, keep it as 0)
     *   1: left eye  (flip into 2)
     *   2: right eye (flip into 1)
     *   flip_idx: [0, 2, 1]
     */
    let flip_idx = keypoints.map(
      row =>
        /** if the flip_index is not set, assume it is not flipped */
        (row.flip_index ?? row.index) +
        /** the index in database is starting from 1, we shift it for yolo v8 dataset format */
        -1,
    )

    saveTextFile(
      join(dataset_dir, 'data.yaml'),
      `
train: ../train/images
val: ../valid/images
test: ../test/images

# Keypoints: ${toString(keypoints.map(k => k.keypoint_name))}
kpt_shape: [${num_keypoints}, ${num_dims}]
flip_idx: ${toString(flip_idx)}

nc: 1 # Number of classes
names: ${toString([class_name])} # Class names
`,
    )
  }
}

function getObjectClass() {
  for (let cls of proxy.class) {
    let keypoints = filter(proxy.keypoint_template, { class_id: cls.id! })
    if (keypoints.length != 0) {
      return {
        class: cls,
        keypoints,
      }
    }
  }

  throw new Error('No class with keypoints found')
}

function toString(data: unknown): string {
  if (Array.isArray(data)) {
    return '[' + data.map(toString).join(', ') + ']'
  }
  return JSON.stringify(data)
}
