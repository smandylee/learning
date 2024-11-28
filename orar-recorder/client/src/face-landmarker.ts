import { FaceLandmarker } from '@mediapipe/tasks-vision'

import { FilesetResolver } from '@mediapipe/tasks-vision'

export async function createFaceLandmarker() {
  const filesetResolver = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm',
  )
  let faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: 'GPU',
    },
    outputFaceBlendshapes: true,
    runningMode: 'IMAGE',
    numFaces: 1,
  })
  await faceLandmarker.setOptions({ runningMode: 'VIDEO' })
  return faceLandmarker
}

export async function detectionFaceLandmarks(
  faceLandmarker: FaceLandmarker,
  video: HTMLVideoElement,
) {
  let startTimeMs = performance.now()
  let results = faceLandmarker.detectForVideo(video, startTimeMs)
  return results
}
