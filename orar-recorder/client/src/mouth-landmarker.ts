import { NormalizedLandmark } from '@mediapipe/tasks-vision'
import { FaceLandmarkerIndex as Index } from './face-landmarker'

export type MouthRegion = {
  top_left: NormalizedLandmark
  top_right: NormalizedLandmark
  bottom_left: NormalizedLandmark
  bottom_right: NormalizedLandmark
  left: number
  right: number
  top: number
  bottom: number
}

export function cropMouthRegion(
  faceLandmarks: NormalizedLandmark[],
): MouthRegion {
  // the left-right is mirror because the user is facing the camera
  let inner_left = faceLandmarks[Index.right_zygomatic]
  let inner_right = faceLandmarks[Index.left_zygomatic]

  // add buffer to left/right
  let width_buffer_rate = 0.25
  let top_left: NormalizedLandmark = {
    x: inner_left.x - (inner_right.x - inner_left.x) * width_buffer_rate,
    y: inner_left.y - (inner_right.y - inner_left.y) * width_buffer_rate,
    z: inner_left.z - (inner_right.z - inner_left.z) * width_buffer_rate,
    visibility: inner_left.visibility,
  }
  let top_right: NormalizedLandmark = {
    x: inner_right.x + (inner_right.x - inner_left.x) * width_buffer_rate,
    y: inner_right.y + (inner_right.y - inner_left.y) * width_buffer_rate,
    z: inner_right.z + (inner_right.z - inner_left.z) * width_buffer_rate,
    visibility: inner_right.visibility,
  }

  let top_middle: NormalizedLandmark = {
    x: (top_right.x + top_left.x) / 2,
    y: (top_right.y + top_left.y) / 2,
    z: (top_right.z + top_left.z) / 2,
    visibility: (top_left.visibility + top_right.visibility) / 2,
  }

  let inner_bottom_middle = faceLandmarks[Index.jaw_middle]

  // add buffer to bottom
  let height_buffer_rate = 1 / 8
  let bottom_middle: NormalizedLandmark = {
    x:
      inner_bottom_middle.x +
      (inner_bottom_middle.x - top_middle.x) * height_buffer_rate,
    y:
      inner_bottom_middle.y +
      (inner_bottom_middle.y - top_middle.y) * height_buffer_rate,
    z:
      inner_bottom_middle.z +
      (inner_bottom_middle.z - top_middle.z) * height_buffer_rate,
    visibility: inner_bottom_middle.visibility,
  }

  let bottom_left: NormalizedLandmark = {
    x: top_left.x + (bottom_middle.x - top_middle.x),
    y: top_left.y + (bottom_middle.y - top_middle.y),
    z: top_left.z + (bottom_middle.z - top_middle.z),
    visibility: (top_left.visibility + bottom_middle.visibility) / 2,
  }
  let bottom_right: NormalizedLandmark = {
    x: top_right.x + (bottom_middle.x - top_middle.x),
    y: top_right.y + (bottom_middle.y - top_middle.y),
    z: top_right.z + (bottom_middle.z - top_middle.z),
    visibility: (top_right.visibility + bottom_middle.visibility) / 2,
  }

  let left = Math.min(top_left.x, bottom_left.x)
  let right = Math.max(top_right.x, bottom_right.x)
  let top = Math.min(top_left.y, top_right.y)
  let bottom = Math.max(bottom_left.y, bottom_right.y)

  top_left = {
    x: left,
    y: top,
    z: top_left.z,
    visibility: top_left.visibility,
  }
  top_right = {
    x: right,
    y: top,
    z: top_right.z,
    visibility: top_right.visibility,
  }
  bottom_left = {
    x: left,
    y: bottom,
    z: bottom_left.z,
    visibility: bottom_left.visibility,
  }
  bottom_right = {
    x: right,
    y: bottom,
    z: bottom_right.z,
    visibility: bottom_right.visibility,
  }

  return {
    top_left,
    top_right,
    bottom_left,
    bottom_right,
    left,
    right,
    top,
    bottom,
  }
}
