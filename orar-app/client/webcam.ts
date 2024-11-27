import {
  FaceLandmarker,
  FilesetResolver,
  DrawingUtils,
  Landmark,
} from '@mediapipe/tasks-vision'
import * as tf from '@tensorflow/tfjs'
// import * as tflite from '@tensorflow/tfjs-tflite'

type Win = {
  currentRound: number
}
let win = window as any as Win
win.currentRound ||= 0

let faceLandmarkerPromise = createFaceLandmarker()
// const modelPromise = await tflite.loadTFLiteModel(
//   'orar-app/best_saved_model/best_float32.tflite',
// )

faceLandmarkerPromise
  .then(() => {
    console.log('AI ready')
  })
  .catch(error => {
    console.log('AI error:', error)
  })

async function createFaceLandmarker() {
  console.log('createFaceLandmarker() run successfully')
  const filesetResolver = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm',
  )
  return await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: 'GPU',
    },
    outputFaceBlendshapes: true,
    runningMode: 'VIDEO',
    numFaces: 1,
  })
}

async function startWebcam(args: {
  mode: 'train' | 'predict'
  onAngleChange: (angle: number) => void
  onLandmarks: (landmarks: Landmark) => void
}) {
  console.log('startWebcam')
  let stream = await navigator.mediaDevices.getUserMedia({ video: true })
  let video = document.getElementById('webcamVideo') as HTMLVideoElement
  video.srcObject = stream
  video.play()
  win.currentRound++
  await loopWebcam(win.currentRound)
}

async function loopWebcam(round: number) {
  if (round !== win.currentRound) {
    return
  }

  let video = document.getElementById('webcamVideo') as HTMLVideoElement
  let videoRect = video.getBoundingClientRect()

  console.log({ width: videoRect.width, height: videoRect.height })

  let canvas = document.getElementById('webcamCanvas') as HTMLCanvasElement
  let context = canvas.getContext('2d')!

  canvas.width = videoRect.width
  canvas.height = videoRect.height

  const drawingUtils = new DrawingUtils(context)

  let faceLandmarker = await faceLandmarkerPromise
  // const model = await modelPromise

  let startTimeMs = performance.now()
  let results = faceLandmarker.detectForVideo(video, startTimeMs)

  // Capture video frame
  const videoFrame = tf.browser.fromPixels(video)
  // Preprocess frame
  // const resizedFrame = tf.image.resizeBilinear(videoFrame, [
  //   inputHeight,
  //   inputWidth,
  // ])
  // const normalizedFrame = resizedFrame.div(255.0).expandDims(0)

  // Perform inference
  // const predictions = model.execute(normalizedFrame) as tf.Tensor

  // Process predictions
  // ...handle predictions...

  // Clean up tensors
  // tf.dispose([videoFrame, resizedFrame, normalizedFrame, predictions])

  // context.drawImage(video, 0, 0, canvas.width, canvas.height)

  for (const landmarks of results.faceLandmarks) {
    // break
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_TESSELATION,
      { color: '#C0C0C070', lineWidth: 1 },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,
      { color: '#FF3030' },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW,
      { color: '#FF3030' },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,
      { color: '#30FF30' },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW,
      { color: '#30FF30' },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
      { color: '#FF00FF' },
    )
    drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LIPS, {
      color: '#E0E0E0',
    })
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
      { color: '#FF3030' },
    )
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
      { color: '#30FF30' },
    )
  }

  // emit('/webcam/landmarks', results.faceLandmarks)

  requestAnimationFrame(() => loopWebcam(round))
}

Object.assign(window, {
  startWebcam,
})
