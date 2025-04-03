import {
  FaceLandmarkerResult,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import {
  BoundingBox,
  BoxModel,
  BoxModelConfig,
  createBoxModel,
  detectBoxLandmarks,
  drawBoxLandmarks,
} from './box-model'
import { cropJawRegion, CropRegion } from './detect-face-region'
import { DrawingContext } from './canvas'

/* jaw box model, crop jaw portion from mediapipe face landmarker */

export let config: BoxModelConfig = {
  model_path: '/saved_models/jaw-box-models/v1.9-80/model.json',
  img_width: 320,
  img_height: 256,
  num_classes: 1,
  confidence_threshold: 0.43,
  iou_threshold: 0.46,
  cropRegion: cropJawRegion,
}

config.confidence_threshold = 0

export type JawLandmarker = BoxModel

export async function createJawLandmarker(): Promise<JawLandmarker> {
  return createBoxModel(config)
}

export type JawLandmarkerResult = {
  jaw_region?: CropRegion
  jaw_bottom?: BoundingBox
}

export async function detectJawLandmarks(
  jawModel: JawLandmarker,
  faceLandmarker: FaceLandmarkerResult,
  src: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  srcSize: { width: number; height: number },
  options?: { skip_threshold?: boolean },
): Promise<JawLandmarkerResult> {
  let conf = config
  if (options?.skip_threshold) {
    conf = { ...conf, confidence_threshold: 0 }
  }
  let result = await detectBoxLandmarks(
    conf,
    jawModel,
    faceLandmarker,
    src,
    srcSize,
  )
  return {
    jaw_region: result.crop_region,
    jaw_bottom: result.box,
  }
}

export function drawJawLandmarks(
  results: JawLandmarkerResult,
  drawingContext: DrawingContext,
  options?: {
    /* 0 to 1 */
    opacity?: number
  },
) {
  drawBoxLandmarks(
    {
      crop_region: results.jaw_region,
      box: results.jaw_bottom,
    },
    drawingContext,
    options,
  )
}
