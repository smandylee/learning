import { startTimer } from '@beenotung/tslib'
import { splitPerson } from './split-person'
import { sampleVideoFrame } from './sample-video-frame'
import { composeDataset, getObjectClass } from './compose-dataset'
import {
  annotateKeypoints,
  hasKeypointsToBeAnnotated,
} from './annotate-keypoints'
import { annotateImage, hasImageToBeAnnotated } from './annotate-image'
import {
  annotateBoundingBox,
  hasBoundingBoxToBeAnnotated,
} from './annotate-bounding-box'
import { hasTrainedModel, trainModel } from './model'
import { initializeModel } from './model'
import { evaluateModel } from './model'
import { startServer } from './server'
import { sleep } from '@beenotung/tslib/async/wait'
import { scanDuration } from './scan-duration'
import { env } from './env'

let debug_sample_video_frame = false
// debug_sample_video_frame = true

let task = env.YOLO_TASK as 'pose'

async function main() {
  let timer = startTimer('init')
  let server = await startServer({ timer })

  // background tasks
  scanDuration({ timer })
  let dataset_size = 0
  {
    // skip compose dataset if the class has not been setup
    let object_class = getObjectClass()
    if (object_class) {
      dataset_size = await composeDataset({ timer, object_class, task })
    }
  }

  let model_promise = initializeModel({ timer })

  if (dataset_size > 0 && !hasTrainedModel()) {
    model_promise = model_promise.then(() => trainModel({ timer }))
  }

  for (;;) {
    await splitPerson({ timer })

    if (debug_sample_video_frame) {
      await sampleVideoFrame({ timer })
      continue
    }

    let evaluateResult = await evaluateModel({ timer })
    if (evaluateResult === 'good') {
      break
    }
    let annotated = false

    if (hasImageToBeAnnotated()) {
      await annotateImage({ timer, server })
      annotated = true
    }

    if (hasBoundingBoxToBeAnnotated()) {
      await annotateBoundingBox({ timer, server })
      annotated = true
    }

    if (hasKeypointsToBeAnnotated()) {
      await annotateKeypoints({ timer, server })
      annotated = true
    }

    if (!annotated) {
      await sampleVideoFrame({ timer })
      await annotateImage({ timer, server })
      await annotateBoundingBox({ timer, server })
      await annotateKeypoints({ timer, server })
    }

    let object_class = getObjectClass()
    if (!object_class) {
      throw new Error('No object class found')
    }
    await composeDataset({ timer, object_class, task })
    model_promise = model_promise.then(() => trainModel({ timer }))
    // timer.next('finish a round')
    // await sleep(1000)
    await sleep(200)
  }
  timer.end()
}

main().catch(e => console.error(e))
