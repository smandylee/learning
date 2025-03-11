import * as tf from '@tensorflow/tfjs'
import {
  FaceLandmarkerResult,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import { detectBox } from 'yolo-helpers/dist/browser'
import { cropMouthRegion, MouthRegion } from './mouth-landmarker'
import { DrawingContext, drawKeypoint } from './canvas'

/* tongue box model v3, crop mouth portion from mediapipe face landmarker */
let model_path = '/saved_models/tongue_models/tongue_detector/v1.7/model.json'
let img_width = 320
let img_height = 256
let num_classes = 1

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
  mouth_region?: MouthRegion
  tongue_tip?: {
    center: NormalizedLandmark
    width: number
    height: number
  }
}

let crop_canvas = document.createElement('canvas')
let crop_context = crop_canvas.getContext('2d')!

// v3 using v11 nano detect model with a single class
export async function detectTongueLandmarks(
  tongueModel: TongueLandmarker,
  faceLandmarkerResult: FaceLandmarkerResult,
  src: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  srcSize: { width: number; height: number },
): Promise<TongueLandmarkerResult> {
  let faceLandmarks = faceLandmarkerResult.faceLandmarks[0]
  if (!faceLandmarks) return {}

  // crop mouth
  let mouth_region = cropMouthRegion(faceLandmarks)

  let crop_top = mouth_region.top * srcSize.height
  let crop_left = mouth_region.left * srcSize.width
  let crop_height = (mouth_region.bottom - mouth_region.top) * srcSize.height
  let crop_width = (mouth_region.right - mouth_region.left) * srcSize.width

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
  // console.timeEnd('detect tongue')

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
    return { mouth_region }
  }

  let box_width = (box.width / img_width) * crop_width
  let box_height = (box.height / img_height) * crop_height
  let box_x = (box.x / img_width) * crop_width + crop_left
  let box_y = (box.y / img_height) * crop_height + crop_top

  let preview_crop = false
  if (preview_crop && box) {
    let box_left = (box.x / img_width) * crop_width - box_width / 2
    let box_top = (box.y / img_height) * crop_height - box_height / 2

    crop_context.strokeStyle = '#00FF007F'
    crop_context.lineWidth = 1
    crop_context.beginPath()

    crop_context.moveTo(box_left, box_top + box_height / 2)
    crop_context.lineTo(box_left + box_width, box_top + box_height / 2)

    crop_context.moveTo(box_left + box_width / 2, box_top)
    crop_context.lineTo(box_left + box_width / 2, box_top + box_height)

    crop_context.stroke()

    let input = crop_canvas.toDataURL('image/jpeg')
    window.open(input)
  }

  return {
    mouth_region,
    tongue_tip: {
      center: {
        x: box_x / srcSize.width,
        y: box_y / srcSize.height,
        z: 0,
        visibility: 1,
      },
      width: box_width / srcSize.width,
      height: box_height / srcSize.height,
    },
  }
}

export function drawTongueLandmarks(
  results: TongueLandmarkerResult,
  drawingContext: DrawingContext,
  options?: {
    /* 0 to 1 */
    opacity?: number
  },
) {
  let { canvas, drawingUtils } = drawingContext

  let opacity = options?.opacity ?? 1
  let keyPointAlpha = Math.floor(opacity * 255)
    .toString(16)
    .padStart(2, '0')
  let mouthAlpha = Math.floor((7 / 16) * opacity * 255)
    .toString(16)
    .padStart(2, '0')

  let { mouth_region, tongue_tip } = results

  if (mouth_region) {
    let region_width = mouth_region.right - mouth_region.left
    let region_height = mouth_region.bottom - mouth_region.top
    drawingUtils.drawBoundingBox(
      {
        originX: mouth_region.left * canvas.width,
        originY: mouth_region.top * canvas.height,
        width: region_width * canvas.width,
        height: region_height * canvas.height,
        angle: 0,
      },
      {
        color: '#00FFFF' + mouthAlpha,
        fillColor: 'transparent',
        lineWidth: 2,
      },
    )
  }

  if (tongue_tip) {
    drawKeypoint(drawingContext, tongue_tip, {
      strokeColor: '#00FF00' + keyPointAlpha,
      lineWidth: 2,
    })

    // drawingUtils.drawBoundingBox(
    //   {
    //     originX: (tongue_tip.center.x - tongue_tip.width / 2) * canvas.width,
    //     originY: (tongue_tip.center.y - tongue_tip.height / 2) * canvas.height,
    //     width: tongue_tip.width * canvas.width,
    //     height: tongue_tip.height * canvas.height,
    //     angle: 0,
    //   },
    //   {
    //     color: '#00FF00' + keyPointAlpha,
    //     fillColor: 'transparent',
    //     lineWidth: 2,
    //   },
    // )
  }
}
