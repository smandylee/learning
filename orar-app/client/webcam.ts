// import * as tf from '@tensorflow/tfjs'
import { WindowStub } from './internal'
import { getAvailableVideoSizes } from './camera-size'
import {
  new_oklab,
  new_rgb,
  oklab_to_rgb,
  range,
  rgb_to_css_string,
} from 'oklab.ts/dist/oklab'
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
const { abs } = Math

let win = window as any as WindowStub

win.camera_round = (win.camera_round || 0) + 1

let oklab = new_oklab()
let rgb = new_rgb()

// type Point = {
//   x: number
//   y: number
// }

// function triangleArea(p1: Point, p2: Point, p3: Point): number {
//   return (
//     Math.abs(
//       p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y),
//     ) / 2
//   )
// }

// let lipsUpperOuter = [146, 61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291]
// let lipsLowerOuter = [146, 91, 181, 84, 17, 314, 405, 321, 375, 291]
// let lipsUpperInner = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308]
// let lipsLowerInner = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308]

// let landmarks: Array<{ x: number; y: number }> = [] // Initialize landmarks

// let upperOuterPoints = extractLipsCoordinates(landmarks, lipsUpperOuter)
// let lowerOuterPoints = extractLipsCoordinates(landmarks, lipsLowerOuter)
// let upperInnerPoints = extractLipsCoordinates(landmarks, lipsUpperInner)
// let lowerInnerPoints = extractLipsCoordinates(landmarks, lipsLowerInner)

// function extractLipsCoordinates(
//   landmarks: Array<{ x: number; y: number }>,
//   indices: number[],
// ): Point[] {
//   return indices.map(index => ({
//     x: landmarks[index].x,
//     y: landmarks[index].y,
//   }))
// }

// let allOuterLipsPoints = [...upperOuterPoints, ...lowerOuterPoints]
// let allInnerLipsPoints = [...upperInnerPoints, ...lowerInnerPoints]

// function calArea(vertices: Point[]) {
//   let n = vertices.length
//   let area = 0
//   for (let i = 1; i < n - 1; i++) {
//     area += triangleArea(vertices[0], vertices[i], vertices[i + 1])
//   }
//   return area
// }

// async function loadTongueModel() {
//   if (!win.tongue_model) {
//     const modelPath = '/saved_models/tongue_model/model.json'
//     win.tongue_model = await tf.loadGraphModel(modelPath)
//   }
//   return win.tongue_model
// }

async function loadFaceLandmarker() {
  if (!win.face_landmarker) {
    win.face_landmarker = await createFaceLandmarker()
  }
  return win.face_landmarker
}

function stopWebcam() {
  win.camera_round = (win.camera_round || 0) + 1
  if (win.camera_stream) {
    win.camera_stream.getTracks().forEach(track => {
      track.stop()
      win.camera_stream?.removeTrack(track)
    })
    win.camera_stream = undefined
  }
  if (!win.camera_session) return
  let session = win.camera_session
  win.camera_session = undefined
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

/* mouth openness */
/* 嘴巴开合 */
const OpenMouth = 1

/* jaw left&right */
/* 嘴巴左右 */
const JawLeftRight = 2

/* pout */
/* 撅嘴 */
const Pout = 3

/* grin */
/* 咧嘴 */
const Grin = 4

export type ActionId =
  | typeof OpenMouth
  | typeof JawLeftRight
  | typeof Pout
  | typeof Grin

async function startWebcam(args: StartWebcamArgs) {
  stopWebcam()
  console.log('startWebcam')
  let { status, facingMode, video, canvas } = args

  // increment camera round, to stop previous round
  let current_round = win.camera_round || 0
  current_round++
  win.camera_round = current_round

  // reset state
  args.scoreMaxSpan.textContent = ''
  args.scoreSpan.textContent = ''
  args.scoreBarIndex.style.left = '0%'
  args.apple.style.setProperty('--size', '0px')

  let context = canvas.getContext('2d')
  if (!context) {
    status.textContent = '2D canvas not supported'
    return
  }
  context.clearRect(0, 0, canvas.width, canvas.height)

  // let tongueModelPromise = loadTongueModel()
  let faceLandmarkerPromise = loadFaceLandmarker()

  // status.textContent = 'Loading tongue model...'
  // tongueModelPromise.catch(err => {
  //   status.textContent = `Error loading tongue model: ${err.message}`
  // })
  // let tongueModel = await tongueModelPromise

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
  win.camera_stream = stream

  video.srcObject = stream
  video.play()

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
    current_round,
    context,
    // tongueModel,
    faceLandmarker,
    ...args,
  })
}

type StartWebcamArgs = {
  status: HTMLElement
  facingMode: 'user' | 'environment'
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  scoreMaxSpan: HTMLElement
  scoreBarIndex: HTMLElement
  scoreSpan: HTMLElement
  scoreMin: number
  scoreMax: number
  apple: HTMLElement
  action_id: ActionId
  onMouthOpenness: (value: number) => void
  distortDegree: (value: number) => void
  poutDegree: (value: number) => void
  grinDegree: (value: number) => void
}
type LoopWebcamArgs = StartWebcamArgs & {
  current_round: number
  context: CanvasRenderingContext2D
  // tongueModel: tf.GraphModel
  faceLandmarker: FaceLandmarker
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
    // tongueModel,
    faceLandmarker,
    scoreMin,
    scoreMax,
    scoreMaxSpan,
    scoreSpan,
    scoreBarIndex,
  } = args
  let scoreRange = scoreMax - scoreMin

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
  videoRect = video.getBoundingClientRect()

  let drawingUtils = new DrawingUtils(context)

  // each frame: 1
  let all_timestamps: number[] = []
  // each frame: 478 x 3
  let all_face_landmarks: number[] = []
  // each frame: 52 x 1
  let all_face_blendshapes: number[] = []
  win.camera_session = {
    all_timestamps,
    all_face_landmarks,
    all_face_blendshapes,
  }

  let i = 0
  let startTimeMs = performance.now()
  let accScore = scoreMin

  function onScore(score: number) {
    if (score > accScore) {
      accScore = score
      scoreMaxSpan.textContent = score.toFixed(2)
    }
    scoreSpan.textContent = score.toFixed(2)

    // calc percentage
    let percentage = (score - scoreMin) / scoreRange
    if (percentage < 0) percentage = 0
    if (percentage > 1) percentage = 1
    scoreBarIndex.style.left = `${percentage * 100}%`

    return percentage
  }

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

    // cheek left: 291 367
    // cheek right: 61 138

    // mouth left: 61
    // mouth right: 291

    // eyes left: 33
    // eyes right: 263

    // mouth top: 0
    // mouth bottom: 17

    // inside mouth left: 78
    // inside mouth right: 308

    // inside mouth top: 13
    // inside mouth bottom: 14

    let upperLip = calcMidpoint(
      faceLandmarkResult.faceLandmarks[0][11],
      faceLandmarkResult.faceLandmarks[0][12],
    )
    let lowerLip = calcMidpoint(
      faceLandmarkResult.faceLandmarks[0][15],
      faceLandmarkResult.faceLandmarks[0][16],
    )
    let leftCheekDistance = calcDistance(
      faceLandmarkResult.faceLandmarks[0][291],
      faceLandmarkResult.faceLandmarks[0][367],
    )
    let rightCheekDistance = calcDistance(
      faceLandmarkResult.faceLandmarks[0][61],
      faceLandmarkResult.faceLandmarks[0][138],
    )
    let eyesDistance = calcDistance(
      faceLandmarkResult.faceLandmarks[0][33],
      faceLandmarkResult.faceLandmarks[0][263],
    )
    // the whole cheek part including left and right cheek
    let cheekDistance = calcDistance(
      faceLandmarkResult.faceLandmarks[0][367],
      faceLandmarkResult.faceLandmarks[0][138],
    )
    let mouthWidth = calcDistance(
      faceLandmarkResult.faceLandmarks[0][61],
      faceLandmarkResult.faceLandmarks[0][291],
    )
    let mouthHeight = calcDistance(
      faceLandmarkResult.faceLandmarks[0][0],
      faceLandmarkResult.faceLandmarks[0][17],
    )
    let insideMouthWidth = calcDistance(
      faceLandmarkResult.faceLandmarks[0][78],
      faceLandmarkResult.faceLandmarks[0][308],
    )
    let insideMouthHeight = calcDistance(
      faceLandmarkResult.faceLandmarks[0][13],
      faceLandmarkResult.faceLandmarks[0][14],
    )
    let mouthPiece = calcDistance(
      faceLandmarkResult.faceLandmarks[0][2],
      faceLandmarkResult.faceLandmarks[0][152],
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

    switch (args.action_id) {
      case OpenMouth: {
        let { apple } = args

        // TODO compare which way of calculation is better, in terms of robustness to varies angle and distance

        // TODO mouth openness v1
        // use inside mouth height and mouthpiece(philtrum+mouth+jaw) length
        // let baseLength = (jawLength + philtrumLength) / 2
        let adjustedMouthOpenness = insideMouthHeight / mouthPiece
        args?.onMouthOpenness(adjustedMouthOpenness)

        // calc mouth openness score
        let score = adjustedMouthOpenness
        let percentage = onScore(score)

        // [bio-feedback] move to center of mouth, not top of lisp
        let x = (upperLip.x + lowerLip.x) / 2
        let y = (upperLip.y + lowerLip.y) / 2
        apple.style.left = `${x * videoRect.width}px`
        apple.style.top = `${y * videoRect.height}px`

        // [bio-feedback] adjust height based on mouth openness
        let height = lowerLip.y - upperLip.y
        let size = (height / 2) * videoRect.height
        apple.style.setProperty('--size', `${size}px`)

        // [bio-feedback] adjust color based on mouth openness
        oklab.L = 0.71
        oklab.a = percentage * range.a.range + range.a.min
        oklab.b = range.b.max
        oklab_to_rgb(oklab, rgb)
        apple.style.backgroundColor = rgb_to_css_string(rgb)

        // TODO mouth openness v2
        // reference: https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation/2928266-mouthclose
        // let jawOpen = getFaceBlendshape(faceLandmarkResult, 'jawOpen')!
        // let mouthClose = getFaceBlendshape(faceLandmarkResult, 'mouthClose')!
        // let mouthOpen = jawOpen.score - mouthClose.score
        // args?.onMouthOpenness(mouthOpen)
        break
      }
      default:
        throw new Error(`Unknown action id: ${args.action_id}`)
    }

    // TODO detect the mouth left/right distortion
    // left and right distortion has same effect as the distortion degree in positive enlarge
    // use left cheek distance and right cheek distance
    let Distortion = abs(leftCheekDistance - rightCheekDistance) / cheekDistance
    args?.distortDegree(Distortion)

    // TODO detect pout degree
    // use inside mouth height and width, and mouth width and height
    let Pout =
      (insideMouthHeight * insideMouthWidth) / (mouthWidth * mouthHeight)
    args?.poutDegree(Pout)

    // TODO detect grin degree
    // use mouth width and cheek distance
    let Grin = mouthWidth / cheekDistance
    args?.grinDegree(Grin)

    // TODO detect mouth left/right
    // reference: https://medium.com/studio-neiro-ai/mediapipe-blendshape-coefficients-visualization-e01e6295c087

    if ('tongue not ready') {
      await new Promise(requestAnimationFrame)
      continue
    }

    // detect tongue

    /* TODO tongue keypoint detection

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

    */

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
