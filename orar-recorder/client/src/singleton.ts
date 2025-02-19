import { FaceLandmarker } from '@mediapipe/tasks-vision'
import { createFaceLandmarker } from './face-landmarker'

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
