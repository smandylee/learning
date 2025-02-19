import { FaceLandmarker } from '@mediapipe/tasks-vision'
import { createFaceLandmarker } from './face-landmarker'

let faceLandmarkerPromise: Promise<FaceLandmarker>

export function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!faceLandmarkerPromise) {
    faceLandmarkerPromise = createFaceLandmarker()
  }
  return faceLandmarkerPromise
}
