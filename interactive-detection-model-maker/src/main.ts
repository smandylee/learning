import { startTimer } from '@beenotung/tslib'
import { splitPerson } from './split-person'
import { sampleVideoFrame } from './sample-video-frame'
import { composeDataset } from './compose-dataset'
import { annotateKeypoints } from './annotate-keypoints'
import { annotateImage } from './annotate-image'
import { annotateBoundingBox } from './annotate-bounding-box'
import { trainModel } from './model'
import { initializeModel } from './model'
import { evaluateModel } from './model'
import { startServer } from './server'

async function main() {
  let timer = startTimer('init')
  let server = await startServer({ timer })
  await splitPerson({ timer })
  await initializeModel({ timer })
  for (;;) {
    let evaluateResult = await evaluateModel({ timer })
    if (evaluateResult === 'good') {
      break
    }
    await annotateImage({ timer, server })
    await annotateBoundingBox({ timer })
    await annotateKeypoints({ timer })
    await sampleVideoFrame({ timer })
    await composeDataset({ timer })
    await trainModel({ timer })
  }
  timer.end()
}

main().catch(e => console.error(e))
