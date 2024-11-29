import * as tf from '@tensorflow/tfjs'
import { WindowStub } from './internal'
import { getAvailableVideoSizes } from './camera-size'
import {
  createFaceLandmarker,
  detectionFaceLandmarks,
  getFaceBlendshape,
} from './face-landmarker'
import {
  DrawingUtils,
  FaceLandmarker,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'

let win = window as any as WindowStub

win.camera_round = (win.camera_round || 0) + 1

async function loadTongueModel() {
  if (!win.tongue_model) {
    const modelPath = '/saved_models/tongue_model/model.json'
    win.tongue_model = await tf.loadGraphModel(modelPath)
  }
  return win.tongue_model
}

async function loadFaceLandmarker() {
  if (!win.face_landmarker) {
    win.face_landmarker = await createFaceLandmarker()
  }
  return win.face_landmarker
}

function stopWebcam() {
  win.camera_round = (win.camera_round || 0) + 1
  if (!win.camera_session) return
  let session = win.camera_session
  win.camera_session = undefined
  session.camera_stream.getTracks().forEach(track => {
    track.stop()
    session.camera_stream.removeTrack(track)
  })
  let type = 'application/octet-stream'
  let formData = new FormData()
  formData.set(
    'timestamps',
    new Blob([new Float32Array(session.all_timestamps)], { type }),
  )
  formData.set(
    'face_landmarks',
    new Blob([new Float32Array(session.all_face_landmarks)], { type }),
  )
  formData.set(
    'face_blendshapes',
    new Blob([new Float32Array(session.all_face_blendshapes)], { type }),
  )
  // TODO send keypoints to server
  return { session, formData }
}

type ActionId =
  /* open mouth */
  | 1
  /* jaw left */
  | 2
  /* jaw right */
  | 3

async function startWebcam(args: {
  status: HTMLElement
  facingMode: 'user' | 'environment'
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  scoreBarIndex: HTMLElement
  onMouthOpenness: (value: number) => void
  action_id: ActionId
}) {
  stopWebcam()
  console.log('startWebcam')
  let { status, facingMode, video, canvas } = args

  let current_round = win.camera_round || 0
  current_round++
  win.camera_round = current_round

  let context = canvas.getContext('2d')
  if (!context) {
    status.textContent = '2D canvas not supported'
    return
  }

  let tongueModelPromise = loadTongueModel()
  let faceLandmarkerPromise = loadFaceLandmarker()

  status.textContent = 'Loading tongue model...'
  tongueModelPromise.catch(err => {
    status.textContent = `Error loading tongue model: ${err.message}`
  })
  let tongueModel = await tongueModelPromise

  status.textContent = 'Loading face landmarker...'
  faceLandmarkerPromise.catch(err => {
    status.textContent = `Error loading face landmarker: ${err.message}`
  })
  let faceLandmarker = await faceLandmarkerPromise

  status.textContent = 'Getting video sizes...'
  let sizes = await getAvailableVideoSizes({
    facingMode,
    onTest(size) {
      status.textContent = `Testing ${size.width}x${size.height}...`
    },
  })
  sizes.sort((a, b) => b.area - a.area)
  status.textContent = `Available sizes: ${sizes.map(s => `${s.width}x${s.height}`).join(', ')}`
  if (sizes.length === 0) {
    status.textContent = 'No available video sizes'
    return
  }
  status.textContent = `Loading camera: ${sizes[0].width}x${sizes[0].height}...`
  let testSize = sizes[1]
  let streamPromise = navigator.mediaDevices.getUserMedia({
    video: {
      facingMode,
      width: { min: testSize.width },
      height: { min: testSize.height },
    },
    audio: true,
  })
  streamPromise.catch(err => {
    status.textContent = `Error getting video stream: ${err.message}`
  })
  let stream = await streamPromise

  video.srcObject = stream
  video.play()
  context.clearRect(0, 0, canvas.width, canvas.height)

  status.textContent = `Loading video...`
  await new Promise(resolve => (args.video.onloadedmetadata = resolve))

  while (video.videoWidth === 0 || video.videoHeight === 0) {
    status.textContent = 'Waiting for video to load...'
    await new Promise(resolve => setTimeout(resolve))
  }

  status.textContent = `Calibrating camera...`
  await new Promise(resolve => setTimeout(resolve, 2000))

  status.textContent = 'Camera ready.'
  safeLoopWebcam({
    stream,
    current_round,
    context,
    tongueModel,
    faceLandmarker,
    ...args,
  })
}

type LoopWebcamArgs = {
  stream: MediaStream
  current_round: number
  status: HTMLElement
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  scoreBarIndex: HTMLElement
  context: CanvasRenderingContext2D
  tongueModel: tf.GraphModel
  faceLandmarker: FaceLandmarker
  onMouthOpenness: (value: number) => void
  action_id: ActionId
}

function safeLoopWebcam(args: LoopWebcamArgs) {
  loopWebcam(args).catch(err => {
    args.status.textContent = `Error in webcam loop: ${err.message}`
    stopWebcam()
  })
}

async function loopWebcam(args: LoopWebcamArgs) {
  let {
    current_round,
    status,
    video,
    canvas,
    context,
    tongueModel,
    faceLandmarker,
  } = args

  if (current_round !== win.camera_round) {
    // current has ended
    stopWebcam()
    return
  }

  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  let videoRect = video.getBoundingClientRect()
  let widthRatio = video.videoWidth / videoRect.width
  let heightRatio = video.videoHeight / videoRect.height

  if (widthRatio > heightRatio) {
    // screen is not wide enough
    console.log('screen is not wide enough')
    let adjustedHeight = video.videoHeight / widthRatio
    video.style.height = `${adjustedHeight}px`
    canvas.style.height = `${adjustedHeight}px`
  } else if (heightRatio > widthRatio) {
    // screen is not tall enough
    console.log('screen is not tall enough')
    let adjustedWidth = video.videoWidth / heightRatio
    video.style.width = `${adjustedWidth}px`
    canvas.style.width = `${adjustedWidth}px`
  }

  let drawingUtils = new DrawingUtils(context)

  // each frame: 1
  let all_timestamps: number[] = []
  // each frame: 478 x 3
  let all_face_landmarks: number[] = []
  // each frame: 52 x 1
  let all_face_blendshapes: number[] = []
  win.camera_session = {
    camera_stream: args.stream,
    all_timestamps,
    all_face_landmarks,
    all_face_blendshapes,
  }

  let i = 0
  let startTimeMs = performance.now()
  while (args.current_round === win.camera_round) {
    i++
    status.textContent = `Detecting from webcam (${i})`

    // detect face landmarks
    let faceLandmarkResult = await detectionFaceLandmarks(faceLandmarker, video)
    context.clearRect(0, 0, canvas.width, canvas.height)

    if (faceLandmarkResult.faceLandmarks.length === 0) {
      // no face detected
      status.textContent = `No face detected (${i})`
      await new Promise(requestAnimationFrame)
      continue
    }
    status.textContent = `Face detected (${i})`

    // store into buffer
    {
      let currentTimeMs = performance.now()
      let timestamp = currentTimeMs - startTimeMs
      all_timestamps.push(timestamp)
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      for (let i = 0; i < 478; i++) {
        let faceLandmark = faceLandmarks[i]
        all_face_landmarks.push(faceLandmark.x)
        all_face_landmarks.push(faceLandmark.y)
        all_face_landmarks.push(faceLandmark.z)
      }
      let faceBlendshapes = faceLandmarkResult.faceBlendshapes[0].categories
      for (let i = 0; i < 52; i++) {
        all_face_blendshapes.push(faceBlendshapes[i].score)
      }
    }

    for (const landmarks of faceLandmarkResult.faceLandmarks) {
      // break
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_TESSELATION,
      //   { color: '#C0C0C070', lineWidth: 1 },
      // )
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,
      //   { color: "#FF3030" }
      // );
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW,
      //   { color: "#FF3030" }
      // );
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,
      //   { color: "#30FF30" }
      // );
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW,
      //   { color: "#30FF30" }
      // );
      drawingUtils.drawConnectors(
        landmarks,
        FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
        { color: '#E0E0E0' },
      )
      drawingUtils.drawConnectors(
        landmarks,
        FaceLandmarker.FACE_LANDMARKS_LIPS,
        { color: '#E0E0E0' },
      )
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
      //   { color: '#FF3030' },
      // )
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
      //   { color: '#30FF30' },
      // )
    }

    // reference: https://raw.githubusercontent.com/tensorflow/tfjs-models/646992fd7ab8237c0dc908f2526301414b417c95/face-landmarks-detection/mesh_map.jpg

    // philtrum (人中) top: 2
    // philtrum (人中) bottom: 0

    // upper lips: 11,12
    // lower lips: 15,16

    // jaw top: 18
    // jaw bottom: 152

    let upperLip = calcMidpoint(
      faceLandmarkResult.faceLandmarks[0][11],
      faceLandmarkResult.faceLandmarks[0][12],
    )
    let lowerLip = calcMidpoint(
      faceLandmarkResult.faceLandmarks[0][15],
      faceLandmarkResult.faceLandmarks[0][16],
    )
    let lipDistance = calcDistance(upperLip, lowerLip)

    let philtrumLength = calcDistance(
      faceLandmarkResult.faceLandmarks[0][2],
      faceLandmarkResult.faceLandmarks[0][0],
    )

    let jawLength = calcDistance(
      faceLandmarkResult.faceLandmarks[0][18],
      faceLandmarkResult.faceLandmarks[0][152],
    )

    // TODO compare which way of calculation is better, in terms of robustness to varies angle and distance

    // TODO mouth openness v1
    let baseLength = (jawLength + philtrumLength) / 2
    let adjustedMouthOpenness = lipDistance / baseLength
    args?.onMouthOpenness(adjustedMouthOpenness)

    let minScore = 0
    let maxScore = 4.5
    let score = adjustedMouthOpenness
    let percentage = (score - minScore) / (maxScore - minScore)
    if (percentage < 0) percentage = 0
    if (percentage > 1) percentage = 1
    args.scoreBarIndex.style.left = `${percentage * 100}%`

    // TODO mouth openness v2
    // reference: https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation/2928266-mouthclose
    let jawOpen = getFaceBlendshape(faceLandmarkResult, 'jawOpen')!
    let mouthClose = getFaceBlendshape(faceLandmarkResult, 'mouthClose')!
    let mouthOpen = jawOpen.score - mouthClose.score
    // args?.onMouthOpenness(mouthOpen)

    // TODO detect mouth left/right
    // reference: https://medium.com/studio-neiro-ai/mediapipe-blendshape-coefficients-visualization-e01e6295c087

    if ('tongue not ready') {
      await new Promise(requestAnimationFrame)
      continue
    }

    // detect tongue

    // Convert video frame to tensor
    const imgTensor = tf.browser.fromPixels(video)
    const resizedTensor = tf.image.resizeBilinear(imgTensor, [640, 640]) // Resize for model input
    const inputTensor = tf.expandDims(resizedTensor, 0) // Add batch dimension

    // Get prediction results
    const predictions = await tongueModel.predict(inputTensor).data()

    // Assuming predictions is an array containing bounding boxes and scores
    const boxes = predictions[0] // Adjust based on your model's output format
    const scores = predictions[1] // Assuming second output is confidence scores

    for (let i = 0; i < boxes.length / 4; i++) {
      const top = boxes[i * 4] * canvas.height // Convert relative coordinates to absolute
      const left = boxes[i * 4 + 1] * canvas.width
      const bottom = boxes[i * 4 + 2] * canvas.height
      const right = boxes[i * 4 + 3] * canvas.width

      const score = scores[i]
      if (score > 0.5) {
        // Confidence threshold
        context.strokeStyle = 'red'
        context.lineWidth = 2
        context.strokeRect(left, top, right - left, bottom - top) // Draw bounding box
        context.fillStyle = 'red'
        context.fillText(
          `Score: ${score.toFixed(2)}`,
          left,
          top > 10 ? top - 5 : 10,
        ) // Display score above box
      }
    }

    imgTensor.dispose() // Clean up tensor memory
    resizedTensor.dispose() // Clean up tensor memory
    inputTensor.dispose() // Clean up tensor memory

    await new Promise(requestAnimationFrame) // Wait for next frame
  }

  stopWebcam()
}

function calcMidpoint(
  p1: NormalizedLandmark,
  p2: NormalizedLandmark,
): NormalizedLandmark {
  let x = (p1.x + p2.x) / 2
  let y = (p1.y + p2.y) / 2
  let z = (p1.z + p2.z) / 2
  let visibility = (p1.visibility + p2.visibility) / 2
  return { x, y, z, visibility }
}

function calcDistance(p1: NormalizedLandmark, p2: NormalizedLandmark) {
  let dx = p1.x - p2.x
  let dy = p1.y - p2.y
  let dz = p1.z - p2.z
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

// Expose startWebcam function to window object
Object.assign(window, {
  startWebcam,
  stopWebcam,
})
