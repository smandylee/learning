import vision from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3'
const { FaceLandmarker, FilesetResolver, DrawingUtils } = vision

let runningMode = 'IMAGE'

// Before we can use HandLandmarker class we must wait for it to finish
// loading. Machine Learning models can be large and take a moment to
// get everything needed to run.
async function createFaceLandmarker() {
  const filesetResolver = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm',
  )
  let faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: 'GPU',
    },
    outputFaceBlendshapes: true,
    runningMode,
    numFaces: 1,
  })
  return faceLandmarker
}
let faceLandmarker

export async function detectFaceLandmarks(image) {
  if (!faceLandmarker) {
    faceLandmarker = await createFaceLandmarker()
  }
  let result = await faceLandmarker.detect(image)
  return result
}
