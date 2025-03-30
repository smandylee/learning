import { isBetween } from '@beenotung/tslib/compare'
import { randomUUID } from 'crypto'
import { config } from 'dotenv'
import { appendFileSync } from 'fs'
import populateEnv from 'populate-env'

config()

export let env = {
  // video source
  SEED_FILE: 'skip',

  // dataset parameters
  RATIO_TRAIN: 0.7,
  RATIO_VAL: 0.2,
  RATIO_TEST: 0.1,
  SAMPLE_GROWTH_RATE: 0.2,
  SAMPLE_CONFIDENCE_THRESHOLD: 1.0,
  SAMPLE_IOU_THRESHOLD: 1.0,
  SAMPLE_MODEL_NAME: 'none',
  // e.g. 0 for all images, 500 for mid-res images, 2000 for high-res images
  SAMPLE_MIN_IMAGE_WIDTH: 0,

  // server parameters
  PORT: 3000,

  // annotation parameters
  AUTO_BOUND: 'none' as 'none' | 'throat' | 'mouth' | 'jaw' | '',
  ANNOTATE_VISIBILITY: 0,

  // auto infer bounding box based on keypoints
  INFER_BOUNDING_BOX_WIDTH_RATE: 0.16,
  INFER_BOUNDING_BOX_HEIGHT_RATE: 0.16,

  // yolo parameters
  TRAIN_EPOCHS: 1,
  IMAGE_SIZE: 128,
  // e.g. keypoint detection model: 'yolo11n-pose.pt'
  // e.g. bounding box detection model: 'yolo11n.pt'
  // e.g. classification model: 'yolo11n-cls.pt'
  YOLO_BASE_MODEL: 'skip',
  YOLO_TASK: (process.env.YOLO_TASK || 'auto') as
    | 'auto'
    | 'pose'
    | 'detect'
    | 'classify'
    | 'segment'
    | '',

  SECRET: process.env.SECRET || '',
}

if (!env.SECRET) {
  env.SECRET = randomUUID()
  let line = `SECRET=${env.SECRET}`
  appendFileSync('.env', '\n' + line + '\n')
}

populateEnv(env, { mode: 'halt' })

if (env.AUTO_BOUND == 'none') {
  env.AUTO_BOUND = ''
}

if (env.SEED_FILE == 'skip') {
  env.SEED_FILE = ''
}

if (
  (env.SAMPLE_CONFIDENCE_THRESHOLD < 1.0 || env.SAMPLE_IOU_THRESHOLD < 1.0) &&
  env.SAMPLE_MODEL_NAME == 'none'
) {
  throw new Error(
    'SAMPLE_MODEL_NAME must be set when SAMPLE_CONFIDENCE_THRESHOLD < 1.0 or SAMPLE_IOU_THRESHOLD < 1.0',
  )
}

if (!isBetween(0.0, env.INFER_BOUNDING_BOX_HEIGHT_RATE, 1.0)) {
  throw new Error('INFER_BOUNDING_BOX_HEIGHT_RATE must be between 0.0 and 1.0')
}
if (!isBetween(0.0, env.INFER_BOUNDING_BOX_WIDTH_RATE, 1.0)) {
  console.log(env)
  throw new Error('INFER_BOUNDING_BOX_WIDTH_RATE must be between 0.0 and 1.0')
}

if (env.YOLO_TASK == 'auto') {
  env.YOLO_TASK = parseModelTask(env.YOLO_BASE_MODEL)
}

function parseModelTask(base_model: string) {
  if (base_model == 'skip') {
    return ''
  }
  if (base_model.endsWith('-pose.pt')) {
    return 'pose' as const
  }
  if (base_model.endsWith('-cls.pt')) {
    return 'classify' as const
  }
  if (base_model.endsWith('-seg.pt')) {
    throw new Error(`Segment model is not supported yet`)
    return 'segment' as const
  }
  if (base_model.endsWith('.pt')) {
    return 'detect' as const
  }
  throw new Error(`Invalid base model: "${base_model}"`)
}
