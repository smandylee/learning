import { startTimer } from '@beenotung/tslib'
import { splitPerson } from './split-person'
import { sampleVideoFrame } from './sample-video-frame'
import { composeDataset } from './compose-dataset'

async function main() {
  let timer = startTimer('init')
  await splitPerson({ timer })
  await initializeModel()
  for (;;) {
    let evaluateResult = await evaluateModel()
    if (evaluateResult === 'good') {
      break
    }
    await sampleVideoFrame({ timer })
    await composeDataset({ timer })
    await trainModel()
  }
  timer.end()
}

// initialize yolo model
async function initializeModel() {
  // setup_env()
  let model = 'yolo11n-pose.pt'
}

// train model
async function trainModel() {}

type EvaluateModelResult = 'good' | 'bad'

// evaluate model by showing metrics during training and visual demo
async function evaluateModel(): Promise<EvaluateModelResult> {
  return 'bad'
}

main().catch(e => console.error(e))
