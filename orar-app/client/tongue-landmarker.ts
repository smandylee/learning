import {
  FaceLandmarkerResult,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import { cropMouthRegion, CropRegion } from './detect-face-region'
import { DrawingContext, drawKeypoint } from './canvas'
import {
  BoundingBox,
  BoxModel,
  BoxModelConfig,
  createBoxModel,
  detectBoxLandmarks,
  drawBoxLandmarks,
} from './box-model'

/* tongue box model, crop mouth portion from mediapipe face landmarker */

export let config: BoxModelConfig = {
  model_path: '/saved_models/tongue-box-models/v1.12-100/model.json',
  img_width: 320,
  img_height: 256,
  num_classes: 1,
  confidence_threshold: 0.68,
  iou_threshold: 0.59,
  cropRegion: cropMouthRegion,
}

export type TongueLandmarker = BoxModel

export async function createTongueLandmarker(): Promise<TongueLandmarker> {
  return createBoxModel(config)
}

export type TongueLandmarkerResult = {
  mouth_region?: CropRegion
  tongue_tip?: BoundingBox
}

export async function detectTongueLandmarks(
  tongueModel: TongueLandmarker,
  faceLandmarker: FaceLandmarkerResult,
  src: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  srcSize: { width: number; height: number },
  options?: { skip_threshold?: boolean },
): Promise<TongueLandmarkerResult> {
  let conf = config
  if (options?.skip_threshold) {
    conf = { ...conf, confidence_threshold: 0 }
  }
  let result = await detectBoxLandmarks(
    conf,
    tongueModel,
    faceLandmarker,
    src,
    srcSize,
  )
  return {
    mouth_region: result.crop_region,
    tongue_tip: result.box,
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
  drawBoxLandmarks(
    {
      crop_region: results.mouth_region,
      box: results.tongue_tip,
    },
    drawingContext,
    options,
  )
}
