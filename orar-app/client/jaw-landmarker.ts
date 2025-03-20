import {
  FaceLandmarkerResult,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import {
  BoxModel,
  BoxModelConfig,
  createBoxModel,
  detectBoxLandmarks,
} from './box-model'
import { cropJawRegion, CropRegion } from './detect-face-region'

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

export type JawLandmarker = BoxModel

export async function createJawLandmarker(): Promise<JawLandmarker> {
  return createBoxModel(config)
}

export type JawLandmarkerResult = {
  jaw_region?: CropRegion
  jaw_bottom?: {
    center: NormalizedLandmark
    width: number
    height: number
  }
}

export async function detectJawLandmarks(
  jawModel: JawLandmarker,
  faceLandmarker: FaceLandmarkerResult,
  src: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  srcSize: { width: number; height: number },
): Promise<JawLandmarkerResult> {
  let result = await detectBoxLandmarks(
    config,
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
