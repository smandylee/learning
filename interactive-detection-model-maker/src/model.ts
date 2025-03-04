import { Timer } from '@beenotung/tslib/timer'
import { setup_env } from './python'
import { join } from 'path'
import { fork } from './child_process'
import { readdirSync } from 'fs'
import { env } from './env'

let base_model = 'yolo11n-pose.pt'

let pwd = process.cwd()

function find_model_path() {
  try {
    let filename = readdirSync('runs/pose')
      .filter(filename => filename.startsWith('train'))
      .map(filename => {
        let version = +(filename.replace('train', '') || '0')
        return { filename, version }
      })
      .sort((a, b) => a.version - b.version)
      .pop()?.filename
    if (filename) {
      let dir = join('runs/pose', filename)
      let weight_path = join(dir, 'weights', 'best.pt')
      let results_path = join(dir, 'results.csv')
      return { dir, weight_path, results_path }
    }
  } catch (error) {
    // not trained yet
  }
  return { weight_path: base_model }
}

async function trainYoloModel(options: { model: string; epochs: number }) {
  let result = await fork('yolo', [
    'task=pose',
    `mode=train`,
    `model=${options.model}`,
    `project=${pwd}/runs/pose`,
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

  timer.next('initialize model')

  await setup_env()

  let result = await fork('yolo', [
    'task=pose',
    `mode=predict`,
    `model=${base_model}`,
    `project=${pwd}/runs/pose`,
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

  timer.next('train model')

  let use_existing_model = true

  await trainYoloModel({
    model:
      // TODO avoid over-train
      use_existing_model ? find_model_path().weight_path : base_model,
    epochs: env.TRAIN_EPOCHS,
  })

  // TODO extract accuracy
  let model = find_model_path()
  // TODO show validation images
  let files = [
    join(model.dir!, 'val_batch0_labels.jpg'),
    join(model.dir!, 'val_batch0_pred.jpg'),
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
