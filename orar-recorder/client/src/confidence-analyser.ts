import { actionClassify, ActionId, calcActionScore } from './action-analyser'
import {
  getVideoForConfidenceAnalysis,
  getVideoForScoreAnalysis,
  saveScoreAnalysisResult,
} from './api/action'
import { uploadFiles } from './api/upload-files'
import { detectFaceLandmarks, drawFaceLandmarks } from './face-landmarker'
import { getFaceLandmarker } from './singleton'
import { createFaceLandmarksCanvas, DrawingContext } from './canvas'
import {
  createTongueLandmarker,
  detectTongueLandmarks,
  drawTongueLandmarks,
  TongueLandmarkerResult,
} from './tongue-landmarker'
import { showError } from './alert'

let isActivated =
  location.origin.includes('localhost') &&
  location.search.includes('mode=confidence-analyser')

let tongue_box_model = 'tongue-box-model-v1.12-100'
let jaw_box_model = 'jaw-box-model-v1.9-80'

let jaw_action_names = [
  'Face at rest',
  'Open jaw wide',
  // 'Jaw left',
  // 'Jaw right',
  // 'Jaw open n close',
  // 'Jaw sideway movement',
  // 'Jaw rotary movement',
]
let tongue_action_names = [
  'Tongue Up',
  'Tongue Down',
  'Tongue Left',
  'Tongue Right',
  // 'Tongue sideways  movement',
  // 'Tongue Up n down',
  // 'Tongue rotary movement',
]
let action_names = [...jaw_action_names, ...tongue_action_names]

async function main() {
  for (let action_name of action_names) {
    let model = jaw_action_names.includes(action_name)
      ? jaw_box_model
      : tongue_box_model
    let json = await getVideoForConfidenceAnalysis({
      query: {
        action_name,
        model,
      },
    })
    if (!json.video) {
      continue
    }
    let { action_sample_id, filename } = json.video
    let video = document.createElement('video')
    video.style.maxWidth = 'calc(100dvw - 1rem)'
    video.style.maxHeight = 'calc(100dvh - 2rem)'
    video.muted = true
    video.playsInline = true
    video.controls = true
    document.body.prepend(video)

    /* preload video */
    await new Promise(resolve => {
      video.onended = resolve
      video.src = filename
      video.play()
    })

    /* ensure the model is warmed up */

    video.remove()
  }
}

if (isActivated) {
  main().catch(error => {
    console.error(error)
    showError({
      title: 'Failed to analyse confidence',
      message: String(error),
    })
  })
}
