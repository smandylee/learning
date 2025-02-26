import * as tf from '@tensorflow/tfjs'
import { drawFaceLandmarks } from './face-landmarker'
import { DrawingUtils } from '@mediapipe/tasks-vision'
import { detectPose } from 'yolo-helpers/dist/browser'

/* tongue model v1 */
let img_width = 640
let img_height = 640
let num_classes = 3 // 0: no_tongue, 1: tip, 2: tongue
let num_keypoints = 5
let num_boxes = 8400

/* tongue model v2 */
// TODO crop mouth portion from mediapipe face landmarker
// TODO use a combined landmark class
/*
let img_width = 128
let img_height = 128
let num_classes = 1
let num_keypoints = 6
let num_boxes = 336
*/

export let config = {
  img_width,
  img_height,
  num_classes,
  num_keypoints,
}

export type TongueLandmarker = tf.GraphModel

export async function createTongueLandmarker(): Promise<TongueLandmarker> {
  let modelPath = './saved_models/tongue_models/tongue_landmarker/v1/model.json'
  let tongueModel = await tf.loadGraphModel(modelPath)
  return tongueModel
}

export type TongueLandmarkerResult = {
  tongue_landmarks: Landmark[]
}

export type Landmark = {
  /** The center of x in pixel unit */
  x: number
  /** The center of y in pixel unit */
  y: number
  /** The width of the bounding box in pixel unit */
  width: number
  /** The height of the bounding box in pixel unit */
  height: number
  /** The confidence of the landmark */
  confidence: number
  /** The keypoints of the landmark */
  keypoints: Keypoint[]
}
export type Keypoint = {
  /** The x coordinates of the keypoint in pixel unit */
  x: number
  /** The y coordinates of the keypoint in pixel unit */
  y: number
  /** The confidence of the keypoint */
  visibility: number
}

// v1 using model with 3 classes
export async function detectTongueLandmarks(
  tongueModel: TongueLandmarker,
  video: HTMLVideoElement,
): Promise<TongueLandmarkerResult> {
  console.time('detect tongue')
  let batches = await detectPose({
    tf,
    num_classes,
    num_keypoints,
    model: tongueModel,
    pixels: video,
  })
  console.timeEnd('detect tongue')

  let no_tongue_prob = 0
  let tip_prob = 0
  let tongue_prob = 0

  for (let detection of batches[0]) {
    switch (detection.class_index) {
      case 0: // no_tongue
        no_tongue_prob = Math.max(no_tongue_prob, detection.confidence)
        break
      case 1: // tip
        tip_prob = Math.max(tip_prob, detection.confidence)
        break
      case 2: // tongue
        tongue_prob = Math.max(tongue_prob, detection.confidence)
        break
    }
  }
  console.log({ no_tongue_prob, tip_prob, tongue_prob })
  // debugger
  // throw new Error('TODO')
  return { tongue_landmarks: [] }
}

// v2 using model with a single class
export function detectTongueLandmarks_v2(
  tongueModel: TongueLandmarker,
  video: HTMLVideoElement,
): TongueLandmarkerResult {
  // TODO tongue keypoint detection

  console.time('detect tongue')
  let outputArray = tf.tidy(() => {
    // Convert video frame to tensor
    const imgTensor = tf.browser.fromPixels(video)

    // TODO crop portion from mediapipe face landmarker

    // Resize for model input
    const resizedTensor = tf.image.resizeBilinear(imgTensor, [
      img_width,
      img_height,
    ])

    // Add batch dimension
    let inputTensor = tf.expandDims(resizedTensor, 0)

    // Normalize to [0, 1]
    inputTensor = inputTensor.div(255.0)

    // Get prediction results
    const outputTensor = tongueModel.predict(inputTensor) as tf.Tensor
    const outputArray = outputTensor.arraySync()
    return outputArray
  })

  // array: 1 x 23 x 336
  const predictions = checkTensorOutput(outputArray)
  // outputTensor.dispose()
  console.timeEnd('detect tongue')

  let tongue_landmarks: Landmark[] = []
  for (let prediction of predictions) {
    // array: 23 x 336
    let length = 4 + num_classes + num_keypoints * 3

    let box_confidence_max = -Number.MAX_VALUE
    let box_confidence_max_index = -1

    // scan to find most likely bounding box of each class
    for (let i = 0; i < prediction[0].length; i++) {
      let box_confidence = prediction[4][i]
      if (box_confidence < 0.5) continue
      if (box_confidence > box_confidence_max) {
        box_confidence_max = box_confidence
        box_confidence_max_index = i
      }
    }
    debugger
    if (box_confidence_max_index === -1) continue

    let box_x = prediction[0][box_confidence_max_index]
    let box_y = prediction[1][box_confidence_max_index]
    let box_width = prediction[2][box_confidence_max_index]
    let box_height = prediction[3][box_confidence_max_index]
    let box_confidence = prediction[4][box_confidence_max_index]

    let keypoints: Keypoint[] = []
    for (let offset = 4 + num_classes; offset < length; offset += 3) {
      let keypoint_x = prediction[offset + 0][box_confidence_max_index]
      let keypoint_y = prediction[offset + 1][box_confidence_max_index]
      let keypoint_visibility = prediction[offset + 2][box_confidence_max_index]
      keypoints.push({
        x: keypoint_x,
        y: keypoint_y,
        visibility: keypoint_visibility,
      })
    }
    tongue_landmarks.push({
      x: box_x,
      y: box_y,
      width: box_width,
      height: box_height,
      confidence: box_confidence,
      keypoints,
    })
  }

  return { tongue_landmarks }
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
  let N = 4 + num_classes + num_keypoints * 3
  if (output[0].length !== N) {
    throw new Error(
      `expect tongue model output be array[1][${N}], but got array[1][${output[0].length}]`,
    )
  }
  if (!Array.isArray(output[0][0])) {
    throw new Error(
      `expect tongue model output be 3d array, got array[1][${N}] of ` +
        toType(output[0][0]),
    )
  }
  if (output[0][0].length !== num_boxes) {
    throw new Error(
      `expect tongue model output be array[1][${N}][${num_boxes}], but got array[1][${N}][${output[0][0].length}]`,
    )
  }
  return output
}

export function drawTongueLandmarks(
  results: TongueLandmarkerResult,
  drawingUtils: DrawingUtils,
  options?: {
    /* 0 to 1 */
    opacity?: number
  },
) {
  if (results.tongue_landmarks.length == 0) return
  let opacity = options?.opacity ?? 1
  let keyPointAlpha = Math.floor(opacity * 255)
    .toString(16)
    .padStart(2, '0')
  debugger
}
