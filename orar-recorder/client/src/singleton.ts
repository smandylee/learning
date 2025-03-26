import { FaceLandmarker } from '@mediapipe/tasks-vision'
import { createFaceLandmarker } from './face-landmarker'
import { createTongueLandmarker, TongueLandmarker } from './tongue-landmarker'
import { JawLandmarker } from './jaw-landmarker'
import { createJawLandmarker } from './jaw-landmarker'

let imageFaceLandmarkerPromise: Promise<FaceLandmarker>
let videoFaceLandmarkerPromise: Promise<FaceLandmarker>

export function getFaceLandmarker(options: {
  runningMode: 'IMAGE' | 'VIDEO'
}): Promise<FaceLandmarker> {
  if (options.runningMode === 'IMAGE') {
    if (!imageFaceLandmarkerPromise) {
      imageFaceLandmarkerPromise = createFaceLandmarker(options)
    }
    return imageFaceLandmarkerPromise
  }
  if (options.runningMode === 'VIDEO') {
    if (!videoFaceLandmarkerPromise) {
      videoFaceLandmarkerPromise = createFaceLandmarker(options)
    }
    return videoFaceLandmarkerPromise
  }
  throw new Error('Invalid running mode')
}

let tongueLandmarkerPromise: Promise<TongueLandmarker>

export function getTongueLandmarker(): Promise<TongueLandmarker> {
  if (!tongueLandmarkerPromise) {
    tongueLandmarkerPromise = createTongueLandmarker()
  }
  return tongueLandmarkerPromise
}

let jawLandmarkerPromise: Promise<JawLandmarker>

export function getJawLandmarker(): Promise<JawLandmarker> {
  if (!jawLandmarkerPromise) {
    jawLandmarkerPromise = createJawLandmarker()
  }
  return jawLandmarkerPromise
}
