import * as tf from '@tensorflow/tfjs'

type Win = {
  currentRound: number
}

let win = window as any as Win
win.currentRound ||= 0

async function loadModel() {
  const modelPath =
    'https://orar.blob.core.windows.net/orarmodel/web_model/model.json' // Adjusted path
  const model = await tf.loadGraphModel(modelPath)
  console.log('Model loaded')
  return model
}

async function startWebcam() {
  console.log('startWebcam')
  let stream = await navigator.mediaDevices.getUserMedia({ video: true })
  let video = document.getElementById('webcamVideo') as HTMLVideoElement

  video.srcObject = stream
  video.play()

  // Wait for the video to be ready before starting the loop
  video.addEventListener('loadeddata', async () => {
    win.currentRound++
    await loopWebcam(win.currentRound)
  })
}

async function loopWebcam(round: number) {
  if (round !== win.currentRound) {
    return
  }

  let video = document.getElementById('webcamVideo') as HTMLVideoElement
  let canvas = document.getElementById('webcamCanvas') as HTMLCanvasElement

  let context = canvas.getContext('2d')!

  // Set canvas dimensions based on video dimensions
  canvas.width = video.videoWidth || 640 // Default to a width if not available
  canvas.height = video.videoHeight || 480 // Default to a height if not available

  const model = await loadModel() // Load model once before entering the loop

  while (round === win.currentRound) {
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
