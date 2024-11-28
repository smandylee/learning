import * as tf from '@tensorflow/tfjs'
import { WindowStub } from './internal'
import { getAvailableVideoSizes } from './camera'

let win = window as any as WindowStub

async function loadModel() {
  if (!win.tongue_model) {
    const modelPath = '/saved_models/tongue_model/model.json'
    win.tongue_model = await tf.loadGraphModel(modelPath)
  }
  return win.tongue_model
}

async function startWebcam(args: {
  status: HTMLElement
  facingMode: 'user' | 'environment'
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
}) {
  console.log('startWebcam')
  let { status, facingMode, video, canvas } = args

  let context = canvas.getContext('2d')
  if (!context) {
    status.textContent = '2D canvas not supported'
    return
  }

  let modelPromise = loadModel()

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
  status.textContent = `Calibrating camera...`
  let stream = await streamPromise
  await new Promise(resolve => setTimeout(resolve, 2000))
  status.textContent = `Loading video...`

  video.srcObject = stream
  video.play()

  let current_round = win.camera_round || 0
  current_round++
  win.camera_round = current_round

  // Wait for the video to be ready before starting the loop
  args.video.onloadeddata = () => {
    status.textContent = 'Loading model...'
    modelPromise.then(model => {
      status.textContent = 'Loaded model'
      safeLoopWebcam({ current_round, context, model, ...args })
    })
    modelPromise.catch(err => {
      status.textContent = `Error loading model: ${err.message}`
    })
  }
}

type LoopWebcamArgs = {
  current_round: number
  status: HTMLElement
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  model: tf.GraphModel
}

function safeLoopWebcam(args: LoopWebcamArgs) {
  loopWebcam(args).catch(err => {
    args.status.textContent = `Error in webcam loop: ${err.message}`
  })
}

async function loopWebcam(args: LoopWebcamArgs) {
  let { current_round, status, video, canvas, context, model } = args

  if (current_round !== win.camera_round) {
    // current has ended
    return
  }

  if (!video.videoWidth || !video.videoHeight) {
    // still loading?
    status.textContent = 'Waiting for video to load...'
    requestAnimationFrame(() => safeLoopWebcam(args))
    return
  }

  status.textContent = `Detecting from webcam (${current_round})`

  canvas.width = video.videoWidth
  canvas.height = video.videoHeight

  while (args.current_round === win.camera_round) {
    context.clearRect(0, 0, canvas.width, canvas.height) // Clear canvas

    // Convert video frame to tensor
    const imgTensor = tf.browser.fromPixels(video)
    const resizedTensor = tf.image.resizeBilinear(imgTensor, [640, 640]) // Resize for model input
    const inputTensor = tf.expandDims(resizedTensor, 0) // Add batch dimension

    // Get prediction results
    const predictions = await model.predict(inputTensor).data()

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
}

// Expose startWebcam function to window object
Object.assign(window, {
  startWebcam,
})
