import { FaceLandmarker, FaceLandmarkerResult } from '@mediapipe/tasks-vision'

import { FilesetResolver } from '@mediapipe/tasks-vision'

export async function createFaceLandmarker() {
  const filesetResolver = await FilesetResolver.forVisionTasks(
    '/npm/@mediapipe/tasks-vision/wasm',
  )
  let faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `/saved_models/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: 'GPU',
    },
    outputFaceBlendshapes: true,
    runningMode: 'IMAGE',
    numFaces: 1,
  })
  await faceLandmarker.setOptions({ runningMode: 'VIDEO' })
  return faceLandmarker
}

export async function detectFaceLandmarks(
  faceLandmarker: FaceLandmarker,
  video: HTMLVideoElement,
): Promise<FaceLandmarkerResult> {
  let startTimeMs = performance.now()
  let results = faceLandmarker.detectForVideo(video, startTimeMs)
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
