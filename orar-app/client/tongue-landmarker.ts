import * as tf from '@tensorflow/tfjs'

export async function createTongueLandmarker() {
  // const modelPath = './saved_models/best_web_model/model.json'
  // const modelPath = './saved_models/tongue_model/model.json'
  const modelPath = './saved_models/yolo11n-pose_web_model/model.json'
  let tongueModel = await tf.loadGraphModel(modelPath)
  return tongueModel
}

export type TongueLandmarkerResult = {
  tongueLandmarks: Landmark[]
}
type Landmark = {
  class_idx: number
  left: number
  top: number
  width: number
  height: number
  confidence: number
  keypoints: Keypoint[]
}
type Keypoint = {
  x: number
  y: number
  visibility: number
}

export async function detectTongueLandmarks(
  tongueModel: tf.GraphModel,
  video: HTMLVideoElement,
): Promise<TongueLandmarkerResult> {
  // TODO tongue keypoint detection

  console.time('detect tongue')
  let outputTensor = tf.tidy(() => {
    // Convert video frame to tensor
    const imgTensor = tf.browser.fromPixels(video)
    const resizedTensor = tf.image.resizeBilinear(imgTensor, [640, 640]) // Resize for model input
    let inputTensor = tf.expandDims(resizedTensor, 0) // Add batch dimension
    inputTensor = inputTensor.div(255.0)
    console.log('inputTensor:', inputTensor.arraySync())

    // Get prediction results
    console.log('Model input tensor shape:', inputTensor.shape)
    const outputTensor = tongueModel.predict(inputTensor) as tf.Tensor
    console.log('Model output tensor:', outputTensor)
    console.log('Prediction shape:', outputTensor.shape)

    return outputTensor
  })

  // array: 1 x 22 x 8400
  const predictions = checkTensorOutput(await outputTensor.array())
  outputTensor.dispose()
  console.timeEnd('detect tongue')
  console.log('Prediction data:', predictions)

  let tongueLandmarks: Landmark[] = []

  // array[1][22][8400]
  let confidenceMax = -Number.MAX_VALUE
  let confidenceMaxIndex = -1
  for (let prediction of predictions) {
    // array[22][8400]
    for (let boxIndex = 0; boxIndex < prediction[0].length; boxIndex++) {
      let center_x = prediction[0][boxIndex]
      let center_y = prediction[1][boxIndex]
      let width = prediction[2][boxIndex]
      let height = prediction[3][boxIndex]
      let confidence = prediction[4][boxIndex]
      let class_idx = prediction[5][boxIndex]
      let keypoints: Keypoint[] = []
      for (let offset = 5; offset + 2 < prediction.length; offset += 3) {
        let x = prediction[offset + 0][boxIndex]
        let y = prediction[offset + 1][boxIndex]
        let visibility = prediction[offset + 2][boxIndex]
        keypoints.push({ x, y, visibility })
      }
      tongueLandmarks.push({
        class_idx,
        left: center_x - width / 2,
        top: center_y - height / 2,
        width,
        height,
        confidence,
        keypoints,
      })
    }
  }
  console.log({
    confidenceMax,
    confidenceMaxIndex,
    tongueLandmarks,
  })
  debugger
  tongueLandmarks = [tongueLandmarks[confidenceMaxIndex]]

  return {
    tongueLandmarks,
  }
}

function toType(data: unknown) {
  return Object.prototype.toString.apply(data)
}

function checkTensorOutput(output: unknown): number[][][] {
  if (!Array.isArray(output)) {
    throw new Error(
      'expect tongue model output be array, but got: ' + toType(output),
    )
  }
  if (output.length !== 1) {
    throw new Error(
      `expect tongue model output be array[1], got: array[${output.length}]`,
    )
  }
  if (!Array.isArray(output[0])) {
    throw new Error(
      `expect tongue model output be 2d array, got array of ` +
        toType(output[0]),
    )
  }
  let N = 22
  N = 56
  if (output[0].length !== N) {
    throw new Error(
      `expect tongue model output be array[1][${N}], but got array[1][${output[0].length}]`,
    )
  }
  if (!Array.isArray(output[0][0])) {
    throw new Error(
      `expect tongue model output be 3d array, got array[1][22] of ` +
        toType(output[0][0]),
    )
  }
  if (output[0][0].length !== 8400) {
    throw new Error(
      `expect tongue model output be array[1][22][8400], but got array[1][22][${output[0][0].length}]`,
    )
  }
  return output
}
