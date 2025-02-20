import {
  DrawingUtils,
  FaceLandmarker,
  FaceLandmarkerResult,
} from '@mediapipe/tasks-vision'

import { FilesetResolver } from '@mediapipe/tasks-vision'

export async function createFaceLandmarker(options: {
  runningMode: 'IMAGE' | 'VIDEO'
}) {
  const filesetResolver = await FilesetResolver.forVisionTasks(
    '/npm/@mediapipe/tasks-vision/wasm',
  )
  let faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `/saved_models/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: 'GPU',
    },
    outputFaceBlendshapes: true,
    runningMode: options.runningMode,
    numFaces: 1,
  })
  return faceLandmarker
}

export function detectFaceLandmarks(
  faceLandmarker: FaceLandmarker,
  video: HTMLVideoElement,
  timestamp = performance.now(),
): FaceLandmarkerResult {
  let results = faceLandmarker.detectForVideo(video, timestamp)
  return results
}

export const faceBlendshapes = [
  '_neutral',
  'browDownLeft',
  'browDownRight',
  'browInnerUp',
  'browOuterUpLeft',
  'browOuterUpRight',
  'cheekPuff',
  'cheekSquintLeft',
  'cheekSquintRight',
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeLookDownLeft',
  'eyeLookDownRight',
  'eyeLookInLeft',
  'eyeLookInRight',
  'eyeLookOutLeft',
  'eyeLookOutRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'eyeSquintLeft',
  'eyeSquintRight',
  'eyeWideLeft',
  'eyeWideRight',
  'jawForward',
  'jawLeft',
  'jawOpen',
  'jawRight',
  'mouthClose',
  'mouthDimpleLeft',
  'mouthDimpleRight',
  'mouthFrownLeft',
  'mouthFrownRight',
  'mouthFunnel',
  'mouthLeft',
  'mouthLowerDownLeft',
  'mouthLowerDownRight',
  'mouthPressLeft',
  'mouthPressRight',
  'mouthPucker',
  'mouthRight',
  'mouthRollLower',
  'mouthRollUpper',
  'mouthShrugLower',
  'mouthShrugUpper',
  'mouthSmileLeft',
  'mouthSmileRight',
  'mouthStretchLeft',
  'mouthStretchRight',
  'mouthUpperUpLeft',
  'mouthUpperUpRight',
  'noseSneerLeft',
  'noseSneerRight',
] as const

export type FaceBlendshape = (typeof faceBlendshapes)[number]

export function getFaceBlendshape(
  result: FaceLandmarkerResult,
  blendshape: FaceBlendshape,
) {
  return result.faceBlendshapes[0].categories.find(
    c => c.categoryName === blendshape,
  )
}

export function drawFaceLandmarks(
  results: FaceLandmarkerResult,
  drawingUtils: DrawingUtils,
  options?: {
    /* 0 to 1 */
    opacity?: number
  },
) {
  let opacity = options?.opacity ?? 1
  let keyPointAlpha = Math.floor(opacity * 255)
    .toString(16)
    .padStart(2, '0')
  let meshAlpha = Math.floor((7 / 16) * opacity * 255)
    .toString(16)
    .padStart(2, '0')
  for (const landmarks of results.faceLandmarks) {
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_TESSELATION,
      { color: '#C0C0C0' + meshAlpha, lineWidth: 1 },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,
      { color: '#FF3030' + keyPointAlpha },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW,
      { color: '#FF3030' + keyPointAlpha },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,
      { color: '#30FF30' + keyPointAlpha },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW,
      { color: '#30FF30' + keyPointAlpha },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
      { color: '#E0E0E0' + keyPointAlpha },
    )
    drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LIPS, {
      color: '#E0E0E0' + keyPointAlpha,
    })
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
      { color: '#FF3030' + keyPointAlpha },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
      { color: '#30FF30' + keyPointAlpha },
    )
  }
}
