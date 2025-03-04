import { Timer } from '@beenotung/tslib/timer'
import { spawn } from 'child_process'
import { setup_env } from './python'

let base_model = 'yolo11n-pose.pt'
let image_size = 640

function runYoloModel(options: {
  model: string
  image_size: number
  epochs: number
}) {
  spawn('yolo', [
    'task=pose',
    'mode=train',
    `model=${options.model}`,
    'data=dataset/data.yaml',
    `epochs=${options.epochs}`,
    `imgsz=${options.image_size}`,
    'degrees=15.0',
    'translate=0.2',
    'scale=0.25',
    'shear=15.0',
    'hsv_h=0.1',
    'hsv_s=0.5',
    'hsv_v=0.4',
    'plots=True',
  ])
}

// initialize yolo model
export async function initializeModel(options: { timer: Timer }) {
  let { timer } = options

  timer.next('initialize model')

  setup_env()
  let model = 'yolo11n-pose.pt'
}

// train mode
export async function trainModel(options: { timer: Timer }) {
  let { timer } = options

  timer.next('train model')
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
