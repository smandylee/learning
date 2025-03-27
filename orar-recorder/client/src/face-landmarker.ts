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
  imageSource: HTMLVideoElement | HTMLCanvasElement,
  timestamp = performance.now(),
): FaceLandmarkerResult {
  let results = faceLandmarker.detectForVideo(imageSource, timestamp)
  return results
}

// reference image: https://storage.googleapis.com/mediapipe-assets/documentation/mediapipe_face_landmark_fullsize.png
// reference code: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/face_landmarker/face_landmarks_connections.ts
export const FaceLandmarkerIndex = {
  right_eyebrow_inner: 285 as const,
  left_eyebrow_inner: 55 as const,

  right_eye_inner: 133 as const,
  left_eye_inner: 362 as const,

  nose_middle: 1 as const,

  // philtrum_top is also nose_bottom
  philtrum_top: 2 as const,
  philtrum_middle: 164 as const,

  jaw_top: 18 as const,
  jaw_bottom: 152 as const,

  upper_lip_top_middle: 0 as const,
  upper_lip_bottom_middle: 13 as const,

  lower_lip_top_middle: 14 as const,
  lower_lip_bottom_middle: 17 as const,

  outer_lip_right_middle: 61 as const,
  outer_lip_left_middle: 291 as const,

  inner_mouth_left: 78 as const,
  inner_mouth_right: 308 as const,

  right_cheek_outer: 138 as const,
  left_cheek_outer: 367 as const,

  // zygomatic bone (颧骨)
  right_zygomatic: 50 as const,
  left_zygomatic: 280 as const,

  jaw_bottom_middle: 152,
  right_jaw_outer: 172,
  left_jaw_outer: 397,
  jaw_top_middle: 18,
  nose_tip: 4,
  brow_bottom_middle: 8,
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

export function getFaceBlendshapeScore(
  faceBlendShape: FaceLandmarkerResult['faceBlendshapes'][number],
  blendshape: FaceBlendshape,
): number {
  let category = faceBlendShape.categories.find(
    c => c.categoryName === blendshape,
  )
  if (!category) {
    throw new Error(`Blendshape ${blendshape} not found`)
  }
  return category.score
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

export function drawMediapipeMouthLandmarks(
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
      FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
      { color: '#E0E0E0' + keyPointAlpha },
    )
    drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LIPS, {
      color: '#E0E0E0' + keyPointAlpha,
    })
  }
}

export function drawMediapipeJawLandmarks(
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
      FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
      { color: '#E0E0E0' + keyPointAlpha },
    )
  }
}
