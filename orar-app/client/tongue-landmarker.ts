import * as tf from '@tensorflow/tfjs'
import { drawFaceLandmarks } from './face-landmarker'
import { DrawingUtils, FaceLandmarkerResult } from '@mediapipe/tasks-vision'
import {
  detectPose,
  getModelInputShape,
  detectBox,
} from 'yolo-helpers/dist/browser'
import { ActionFormula, cropMouthRegion } from './action-analyser'

/* tongue pose model v1 */
/*
let img_width = 640
let img_height = 640
let num_classes = 3 // 0: no_tongue, 1: tip, 2: tongue
let num_keypoints = 5
let num_boxes = 8400
*/

/* tongue pose model v2, crop mouth portion from mediapipe face landmarker */
/*
let img_width = 128
let img_height = 128
let num_classes = 1
let num_keypoints = 6
let num_boxes = 336
*/
let num_keypoints = 6

/* tongue box model v3, crop mouth portion from mediapipe face landmarker */
let model_path = '/saved_models/tongue_models/tongue_detector/v1.7/model.json'
let img_width = 320
let img_height = 256
let num_classes = 1
let num_boxes = 1334

export let config = {
  img_width,
  img_height,
  num_classes,
}

export type TongueLandmarker = tf.GraphModel

export async function createTongueLandmarker(): Promise<TongueLandmarker> {
  let tongueModel = await tf.loadGraphModel(model_path)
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
  // visibility: number
}

// v1 using v11 nano pose model with 3 classes
export async function detectTongueLandmarks_v1(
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

let crop_canvas = document.createElement('canvas')
let crop_context = crop_canvas.getContext('2d')!

// v2 using v11 nano pose model with a single class
export async function detectTongueLandmarks_v2(
  tongueModel: TongueLandmarker,
  faceLandmarkerResult: FaceLandmarkerResult,
  src: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  src_width: number,
  src_height: number,
): Promise<TongueLandmarkerResult> {
  let faceLandmarks = faceLandmarkerResult.faceLandmarks[0]
  if (!faceLandmarks) return { tongue_landmarks: [] }

  // crop mouth
  let crop_rect = cropMouthRegion(faceLandmarks)

  let crop_top = crop_rect.min_y * src_height
  let crop_left = crop_rect.min_x * src_width
  let crop_height = (crop_rect.max_y - crop_rect.min_y) * src_height
  let crop_width = (crop_rect.max_x - crop_rect.min_x) * src_width

  crop_canvas.width = crop_width
  crop_canvas.height = crop_height

  crop_context.drawImage(
    src,
    crop_left,
    crop_top,
    crop_width,
    crop_height,
    0,
    0,
    crop_width,
    crop_height,
  )

  // console.time('detect tongue')
  let outputTensor = tf.tidy(() => {
    // Convert video frame to tensor
    const imgTensor = tf.browser.fromPixels(crop_canvas)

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
    return outputTensor
  })
  const outputArray = await outputTensor.array()
  outputTensor.dispose()

  // array: 1 x 23 x 336
  const predictions = checkTensorOutput(outputArray)
  // console.timeEnd('detect tongue')

  let tongue_landmarks: Landmark[] = []
  for (let prediction of predictions) {
    // array: 23 x 336
    // let length = 4 + num_classes + num_keypoints * 3 // with visibility
    let length = 4 + num_classes + num_keypoints * 2 // without visibility

    let box_confidence_max = -Number.MAX_VALUE
    let box_confidence_max_index = -1

    // scan to find most likely bounding box of each class
    for (let i = 0; i < prediction[0].length; i++) {
      let box_confidence = prediction[4][i]
      let min_confidence = 0.5
      if (box_confidence < min_confidence) continue
      if (box_confidence > box_confidence_max) {
        box_confidence_max = box_confidence
        box_confidence_max_index = i
      }
    }
    if (box_confidence_max_index === -1) continue

    let box_x = prediction[0][box_confidence_max_index]
    let box_y = prediction[1][box_confidence_max_index]
    let box_width = prediction[2][box_confidence_max_index]
    let box_height = prediction[3][box_confidence_max_index]
    let box_confidence = prediction[4][box_confidence_max_index]

    let keypoints: Keypoint[] = []
    for (
      let offset = 4 + num_classes;
      offset < length;
      offset +=
        // 3 // with visibility
        2 // without visibility
    ) {
      let keypoint_x =
        (prediction[offset + 0][box_confidence_max_index] + crop_left) /
        src_width
      let keypoint_y =
        (prediction[offset + 1][box_confidence_max_index] + crop_top) /
        src_height
      // let keypoint_visibility = prediction[offset + 2][box_confidence_max_index]
      keypoints.push({
        x: keypoint_x,
        y: keypoint_y,
        // visibility: keypoint_visibility,
      })
    }
    tongue_landmarks.push({
      x: (box_x + crop_left) / src_width,
      y: (box_y + crop_top) / src_height,
      width: box_width / src_width,
      height: box_height / src_height,
      confidence: box_confidence,
      keypoints,
    })
  }

  return { tongue_landmarks }
}

// v3 using v11 nano detect model with a single class
export async function detectTongueLandmarks(
  tongueModel: TongueLandmarker,
  faceLandmarkerResult: FaceLandmarkerResult,
  src: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  src_width: number,
  src_height: number,
): Promise<TongueLandmarkerResult> {
  let faceLandmarks = faceLandmarkerResult.faceLandmarks[0]
  if (!faceLandmarks) {
    // face landmarks not detected
    return { tongue_landmarks: [] }
  }

  // crop mouth
  let crop_rect = cropMouthRegion(faceLandmarks)

  let crop_top = crop_rect.min_y * src_height
  let crop_left = crop_rect.min_x * src_width
  let crop_height = (crop_rect.max_y - crop_rect.min_y) * src_height
  let crop_width = (crop_rect.max_x - crop_rect.min_x) * src_width

  crop_canvas.width = crop_width
  crop_canvas.height = crop_height

  crop_context.drawImage(
    src,
    crop_left,
    crop_top,
    crop_width,
    crop_height,
    0,
    0,
    crop_width,
    crop_height,
  )

  console.time('detect tongue')
  let result = await detectBox({
    model: tongueModel,
    input_shape: {
      width: img_width,
      height: img_height,
    },
    pixels: crop_canvas,
    tf,
    num_classes,
    maxOutputSize: 1,
    scoreThreshold: 0.5,
  })
  console.timeEnd('detect tongue')

  let box = result[0][0]

  // Draw bounding box on the crop_canvas before generating the data URL
  if (box) {
    // Calculate bounding box coordinates relative to crop_canvas
    let box_width = (box.width / img_width) * crop_width
    let box_height = (box.height / img_height) * crop_height
    let box_x = (box.x / img_width) * crop_width - box_width / 2
    let box_y = (box.y / img_height) * crop_height - box_height / 2

    // Set drawing styles
    crop_context.strokeStyle = 'green'
    crop_context.lineWidth = 3
    crop_context.fillStyle = 'rgba(255, 0, 0, 0)' // transparent

    // Draw rectangle
    crop_context.fillRect(box_x, box_y, box_width, box_height)
    crop_context.strokeRect(box_x, box_y, box_width, box_height)
  }

  // FIXME, correct the crop box, looks like the x,y axis is inverted
  let input = crop_canvas.toDataURL('image/jpeg')
  // window.open(input)
  console.log({ box })
  if (!box) {
    // not high enough confidence
    return { tongue_landmarks: [] }
  }

  let box_width = (box.width / img_width) * crop_width
  let box_height = (box.height / img_height) * crop_height
  let box_x = (box.x / img_width) * crop_width + crop_left
  let box_y = (box.y / img_height) * crop_height + crop_top

  return {
    tongue_landmarks: [
      {
        x: box_x,
        y: box_y,
        width: box_width,
        height: box_height,
        confidence: box.confidence,
        keypoints: [
          {
            x: box_x + box_width / 2,
            y: box_y + box_height / 2,
          },
        ],
      },
    ],
  }
}

export async function detectTongueLandmarks_v4(
  tongueModel: TongueLandmarker,
  faceLandmarkerResult: FaceLandmarkerResult,
  src: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  src_width: number,
  src_height: number,
): Promise<TongueLandmarkerResult> {
  console.log('Using tongue segmentation model v4 for prediction')

  // Check if face is detected
  let faceLandmarks = faceLandmarkerResult.faceLandmarks[0]
  if (!faceLandmarks) return { tongue_landmarks: [] }

  // Crop mouth region
  let crop_rect = cropMouthRegion(faceLandmarks)
  let crop_top = crop_rect.min_y * src_height
  let crop_left = crop_rect.min_x * src_width
  let crop_height = (crop_rect.max_y - crop_rect.min_y) * src_height
  let crop_width = (crop_rect.max_x - crop_rect.min_x) * src_width

  // Prepare canvas for cropping
  crop_canvas.width = crop_width
  crop_canvas.height = crop_height
  crop_context.clearRect(0, 0, crop_width, crop_height)

  // Draw cropped region to canvas
  crop_context.drawImage(
    src,
    crop_left,
    crop_top,
    crop_width,
    crop_height,
    0,
    0,
    crop_width,
    crop_height,
  )

  // Preprocess image
  console.time('Image preprocessing')
  // Resize to model input dimensions
  const targetSize = 640 // Model input size
  const resizeCanvas = document.createElement('canvas')
  resizeCanvas.width = targetSize
  resizeCanvas.height = targetSize
  const resizeContext = resizeCanvas.getContext('2d')

  if (!resizeContext) {
    console.error('Cannot create 2D context')
    return { tongue_landmarks: [] }
  }

  // Resize image
  resizeContext.drawImage(crop_canvas, 0, 0, targetSize, targetSize)

  // Convert to tensor
  const imageTensor = tf.browser.fromPixels(resizeCanvas)

  // Normalize [0-255] -> [0-1]
  const normalized = tf.div(imageTensor, 255)

  // Add batch dimension
  const batched = tf.expandDims(normalized, 0)
  console.timeEnd('Image preprocessing')

  // Run model prediction
  console.time('Model prediction')
  try {
    const predictions = (await tongueModel.predict(batched)) as tf.Tensor[]
    console.timeEnd('Model prediction')

    // Print prediction tensor shapes for debugging
    console.log('Number of prediction tensors:', predictions.length)
    predictions.forEach((tensor, i) => {
      console.log(`Prediction tensor ${i} shape:`, tensor.shape)
    })

    // Process prediction results
    console.time('Processing prediction results')

    // Get bounding box data
    const boxesData = (await predictions[0].arraySync()) as number[][][]

    // If there's a second tensor, it's mask data
    let masksData: any[][][] = []
    if (predictions.length > 1) {
      masksData = (await predictions[1].arraySync()) as any[][][]
    }

    console.log('Number of detected bounding boxes:', boxesData[0]?.length || 0)

    // Store tongue and tip detection results
    let tongueDetection = null
    let tipDetection = null
    let tongueConfidence = 0
    let tipConfidence = 0

    // According to metadata.yaml, class IDs are: 0: tip, 1: tongue
    if (boxesData[0] && boxesData[0].length > 0) {
      for (let i = 0; i < boxesData[0].length; i++) {
        const box = boxesData[0][i]

        // According to YOLO format, first 4 elements are bounding box coordinates, 5th is confidence
        const confidence = box[4] // Confidence
        const confThreshold = 0.01 // Confidence threshold

        // Get class ID (class probabilities start from the 6th element)
        const classProbs = box.slice(5)
        const classId = classProbs.indexOf(Math.max(...classProbs))

        console.log(
          `Bounding box ${i} class ID: ${classId}, confidence: ${confidence}`,
        )

        if (confidence < confThreshold) {
          console.log(`Bounding box ${i} confidence below threshold, skipping`)
          continue
        }

        // Process tip class (tip, ID=0)
        if (classId === 0 && confidence > tipConfidence) {
          tipConfidence = confidence

          // Get bounding box coordinates (YOLO format: x_center, y_center, width, height)
          const x_center = box[0] * targetSize
          const y_center = box[1] * targetSize
          const width = box[2] * targetSize
          const height = box[3] * targetSize

          // Convert to actual coordinates
          const x =
            ((x_center - width / 2) / targetSize) * crop_width + crop_left
          const y =
            ((y_center - height / 2) / targetSize) * crop_height + crop_top
          const w = (width / targetSize) * crop_width
          const h = (height / targetSize) * crop_height

          tipDetection = {
            x,
            y,
            width: w,
            height: h,
            confidence,
            keypoints: [
              { x: x + w / 2, y: y + h / 2 }, // Center point as keypoint
            ],
          }
        }

        // Process tongue class (tongue, ID=1)
        else if (classId === 1 && confidence > tongueConfidence) {
          tongueConfidence = confidence

          // Get bounding box coordinates (YOLO format: x_center, y_center, width, height)
          const x_center = box[0] * targetSize
          const y_center = box[1] * targetSize
          const width = box[2] * targetSize
          const height = box[3] * targetSize

          // Convert to actual coordinates
          const x =
            ((x_center - width / 2) / targetSize) * crop_width + crop_left
          const y =
            ((y_center - height / 2) / targetSize) * crop_height + crop_top
          const w = (width / targetSize) * crop_width
          const h = (height / targetSize) * crop_height

          tongueDetection = {
            x,
            y,
            width: w,
            height: h,
            confidence,
            keypoints: [
              { x: x + w / 2, y: y + h / 2 }, // Center point as keypoint
            ],
          }
        }
      }
    }

    console.timeEnd('Processing prediction results')

    // Clean up memory
    batched.dispose()
    imageTensor.dispose()
    normalized.dispose()
    predictions.forEach(tensor => tensor.dispose())

    // Return results
    const result: TongueLandmarkerResult = {
      tongue_landmarks: [],
    }

    if (tongueDetection) {
      result.tongue_landmarks.push(tongueDetection)
    }

    if (tipDetection) {
      result.tongue_landmarks.push(tipDetection)
    }

    return result
  } catch (error) {
    console.error('Error during model prediction:', error)

    // Clean up memory
    batched.dispose()
    imageTensor.dispose()
    normalized.dispose()

    return { tongue_landmarks: [] }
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
  // let N = 4 + num_classes + num_keypoints * 3 // with visibility
  let N = 4 + num_classes + num_keypoints * 2 // without visibility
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
  let box = results.tongue_landmarks[0]
  drawingUtils.drawBoundingBox(
    {
      originX: box.x - box.width / 2,
      originY: box.y - box.height / 2,
      width: box.width,
      height: box.height,
      angle: 0,
    },
    {
      color: '#00FF00' + keyPointAlpha,
      // lineWidth: 1,
    },
  )
}
