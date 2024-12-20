import { proxy } from './proxy'

async function main() {
  await loadVideos()
  await splitVideos()
  await initializeModel()
  for (;;) {
    let evaluateResult = await evaluateModel()
    if (evaluateResult === 'good') {
      break
    }
    await sampleFrames()
    await composeDataset()
    await trainModel()
  }
}

// initialize yolo model
async function initializeModel() {}

// load videos from web server / local file system
async function loadVideos() {}

// split videos for train/val/test (by person, action)
async function splitVideos() {}

// sample frames from video (by mid point of timestamp)
async function sampleFrames() {}

// compose dataset in yolov8 format
async function composeDataset() {}

// train model
async function trainModel() {}

type EvaluateModelResult = 'good' | 'bad'

// evaluate model by showing metrics during training and visual demo
async function evaluateModel(): Promise<EvaluateModelResult> {
  return 'good'
}

main().catch(e => console.error(e))
