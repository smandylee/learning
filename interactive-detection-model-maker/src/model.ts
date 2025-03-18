import { Timer } from '@beenotung/tslib/timer'
import { setup_env } from './python'
import { join } from 'path'
import { fork } from './child_process'
import { existsSync, readdirSync, readFileSync } from 'fs'
import { env } from './env'

let pwd = process.cwd()

let base_model = env.YOLO_BASE_MODEL

export function hasTrainedModel() {
  return findModelPath().weight_path != base_model
}

export function findModelPath() {
  try {
    let list_dir = join('runs', env.YOLO_TASK)
    let best = readdirSync(list_dir)
      .filter(filename => filename.startsWith('train'))
      .map(filename => {
        let version = +(filename.replace('train', '') || '0')
        let dir = join(list_dir, filename)
        let weight_path = join(dir, 'weights', 'best.pt')
        let results_path = join(dir, 'results.csv')
        return { dir, version, weight_path, results_path }
      })
      .filter(model => existsSync(model.weight_path) && model.results_path)
      .sort((a, b) => a.version - b.version)
      .pop()
    if (best) {
      return best
    }
  } catch (error) {
    // not trained yet
  }
  return { dir: '.', weight_path: base_model }
}

async function trainYoloModel(options: { model: string; epochs: number }) {
  let task = env.YOLO_TASK
  let result = await fork('yolo', [
    `task=${task}`,
    `mode=train`,
    `model=${options.model}`,
    `project=${pwd}/runs/${task}`,
    `data=${pwd}/dataset/data.yaml`,
    `epochs=${options.epochs}`,
    `imgsz=${env.IMAGE_SIZE}`,
    'degrees=15.0',
    'translate=0.2',
    'scale=0.25',
    'shear=15.0',
    'hsv_h=0.1',
    'hsv_s=0.5',
    'hsv_v=0.4',
    'plots=True',
  ])
  if (result.code != 0) {
    console.log(result.stdout)
    console.error(result.stderr)
    throw new Error(`Failed to train yolo model`)
  }
}

// initialize yolo model
export async function initializeModel(options: { timer: Timer }) {
  let { timer } = options

  if (base_model == 'skip') {
    return
  }

  timer.next('initialize model')

  await setup_env()

  let result = await fork('yolo', [
    `task=${env.YOLO_TASK}`,
    `mode=predict`,
    `model=${base_model}`,
    `project=${pwd}/runs/${env.YOLO_TASK}`,
    `source='https://pose-responsive-theme.myshopify.com/cdn/shop/collections/pose-ecommerce-responsive-men-women-fashion-shop-shopify-theme-collection-image-1-themetidy_1024x1024.jpg'`,
  ])

  if (result.code != 0) {
    console.log(result.stdout)
    console.error(result.stderr)
    throw new Error('Failed to initialize model')
  }
}

// train mode
export async function trainModel(options: { timer: Timer }) {
  let { timer } = options

  if (base_model == 'skip') {
    return
  }

  timer.next('train model')

  let use_existing_model = true

  await trainYoloModel({
    model:
      // TODO avoid over-train
      use_existing_model ? findModelPath().weight_path : base_model,
    epochs: env.TRAIN_EPOCHS,
  })

  // TODO extract accuracy
  let model = findModelPath()
  // TODO show validation images
  let files = [
    join(model.dir, 'val_batch0_labels.jpg'),
    join(model.dir, 'val_batch0_pred.jpg'),
  ]
  console.log(files)
  for (let file of files) {
    fork('chrome', [file])
  }
}

export type EvaluateModelResult = 'good' | 'bad'

// evaluate model by showing metrics during training and visual demo
export async function evaluateModel(options: {
  timer: Timer
}): Promise<EvaluateModelResult> {
  let { timer } = options

  timer.next('evaluate model')

  for (;;) {
    // let ans = await ask('TODO: evaluate model [good/bad]: ')
    let ans = 'bad'
    switch (ans) {
      case 'good':
        return 'good'
      case 'bad':
        return 'bad'
      default:
        console.log('Error: invalid answer')
        continue
    }
  }
}

export function getModelUrl() {
  // e.g. '/saved_models/box-models/v1.12-200/model.json'
  // lines starting with '#' are ignored
  let modelUrl = readFileSync('model-url.txt', 'utf8')
    .trim()
    .split('\n')
    .map(line => line.trim())
    .find(line => !line.startsWith('#') && line.length > 0)
  if (!modelUrl) {
    throw new Error('model-url.txt is empty or invalid')
  }
  return { modelUrl }
}
