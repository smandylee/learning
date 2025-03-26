import * as tf from '@tensorflow/tfjs'
import { CropRegion } from './detect-face-region'
import {
  FaceLandmarkerResult,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import { detectBox } from 'yolo-helpers/dist/yolo-box/browser'
import { DrawingContext, drawKeypoint } from './canvas'

// v3 using v11 nano detect model with a single class
export type BoxModelConfig = {
  model_path: string
  img_width: number
  img_height: number
  num_classes: 1
  confidence_threshold: number
  iou_threshold: number
  cropRegion(faceLandmarks: NormalizedLandmark[]): CropRegion
}

export type BoxModel = tf.GraphModel

export async function createBoxModel(
  config: BoxModelConfig,
): Promise<BoxModel> {
  let model = await tf.loadGraphModel(config.model_path)
  return model
}

export type BoxModelResult = {
  crop_region?: CropRegion
  box?: BoundingBox
}

export type BoundingBox = {
  center: NormalizedLandmark
  confidence: number
  width: number
  height: number
}

let crop_canvas = document.createElement('canvas')
let crop_context = crop_canvas.getContext('2d')!

export async function detectBoxLandmarks(
  config: BoxModelConfig,
  boxModel: BoxModel,
  faceLandmarker: FaceLandmarkerResult,
  src: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  srcSize: { width: number; height: number },
): Promise<BoxModelResult> {
  let faceLandmarks = faceLandmarker.faceLandmarks[0]
  if (!faceLandmarks) return {}

  let crop_region = config.cropRegion(faceLandmarks)

  let crop_top = crop_region.top * srcSize.height
  let crop_left = crop_region.left * srcSize.width
  let crop_height = (crop_region.bottom - crop_region.top) * srcSize.height
  let crop_width = (crop_region.right - crop_region.left) * srcSize.width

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

  let { img_width, img_height } = config

  let result = await detectBox({
    model: boxModel,
    input_shape: {
      width: img_width,
      height: img_height,
    },
    pixels: crop_canvas,
    tf,
    num_classes: 1,
    maxOutputSize: 1,
    scoreThreshold: config.confidence_threshold,
    iouThreshold: config.iou_threshold,
  })

  let box = result[0][0]

  if (!box) {
    return { crop_region }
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
    crop_region,
    box: {
      center: {
        x: box_x / srcSize.width,
        y: box_y / srcSize.height,
        z: 0,
        visibility: 1,
      },
      confidence: box.confidence,
      width: box_width / srcSize.width,
      height: box_height / srcSize.height,
    },
  }
}

export function drawBoxLandmarks(
  results: BoxModelResult,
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

  let { crop_region, box } = results

  if (crop_region) {
    let region_width = crop_region.right - crop_region.left
    let region_height = crop_region.bottom - crop_region.top
    drawingUtils.drawBoundingBox(
      {
        originX: crop_region.left * canvas.width,
        originY: crop_region.top * canvas.height,
        width: region_width * canvas.width,
        height: region_height * canvas.height,
        angle: 0,
      },
      {
        color: '#00FFFF' + mouthAlpha,
        fillColor: 'transparent',
        // lineWidth: 4,
      },
    )
  }

  if (box) {
    drawKeypoint(drawingContext, box, {
      strokeColor: '#00FF00' + keyPointAlpha,
      lineWidth: 2,
    })
  }
}
