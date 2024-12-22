import { Timer } from '@beenotung/tslib/timer'
import { ask } from 'npm-init-helper'

// initialize yolo model
export async function initializeModel(options: { timer: Timer }) {
  let { timer } = options

  timer.next('initialize model')

  // setup_env()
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
