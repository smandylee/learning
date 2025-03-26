import { NormalizedLandmark } from '@mediapipe/tasks-vision'
import { FaceLandmarkerIndex as Index } from './face-landmarker'

export type CropRegion = {
  // top_left: NormalizedLandmark
  // top_right: NormalizedLandmark
  // bottom_left: NormalizedLandmark
  // bottom_right: NormalizedLandmark
  left: number
  right: number
  top: number
  bottom: number
}

export function cropMouthRegion(
  faceLandmarks: NormalizedLandmark[],
): CropRegion {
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

  let inner_bottom_middle = faceLandmarks[Index.jaw_bottom]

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

  // top_left = {
  //   x: left,
  //   y: top,
  //   z: top_left.z,
  //   visibility: top_left.visibility,
  // }
  // top_right = {
  //   x: right,
  //   y: top,
  //   z: top_right.z,
  //   visibility: top_right.visibility,
  // }
  // bottom_left = {
  //   x: left,
  //   y: bottom,
  //   z: bottom_left.z,
  //   visibility: bottom_left.visibility,
  // }
  // bottom_right = {
  //   x: right,
  //   y: bottom,
  //   z: bottom_right.z,
  //   visibility: bottom_right.visibility,
  // }

  return {
    // top_left,
    // top_right,
    // bottom_left,
    // bottom_right,
    left,
    right,
    top,
    bottom,
  }
}

export function cropJawRegion(faceLandmarks: NormalizedLandmark[]): CropRegion {
  let jaw_bottom = faceLandmarks[Index.jaw_bottom_middle]
  let jaw_top = faceLandmarks[Index.jaw_top_middle]
  let jaw_left = faceLandmarks[Index.right_jaw_outer]
  let jaw_right = faceLandmarks[Index.left_jaw_outer]

  let center = jaw_bottom
  let bottom = {
    x: center.x + (jaw_bottom.x - jaw_top.x) * 3,
    y: center.y + (jaw_bottom.y - jaw_top.y) * 3,
    z: center.z + (jaw_bottom.z - jaw_top.z) * 3,
  }
  let top = {
    x: center.x - (jaw_bottom.x - jaw_top.x) * 1.5,
    y: center.y - (jaw_bottom.y - jaw_top.y) * 1.5,
    z: center.z - (jaw_bottom.z - jaw_top.z) * 1.5,
  }
  let left = {
    x: center.x - ((jaw_right.x - jaw_left.x) / 2) * 1.5,
    y: center.y - ((jaw_right.y - jaw_left.y) / 2) * 1.5,
    z: center.z - ((jaw_right.z - jaw_left.z) / 2) * 1.5,
  }
  let right = {
    x: center.x + ((jaw_right.x - jaw_left.x) / 2) * 1.5,
    y: center.y + ((jaw_right.y - jaw_left.y) / 2) * 1.5,
    z: center.z + ((jaw_right.z - jaw_left.z) / 2) * 1.5,
  }

  let top_left = {
    x: top.x - (right.x - left.x) / 2,
    y: top.y - (right.y - left.y) / 2,
    z: top.z - (right.z - left.z) / 2,
  }
  let top_right = {
    x: top.x + (right.x - left.x) / 2,
    y: top.y + (right.y - left.y) / 2,
    z: top.z + (right.z - left.z) / 2,
  }
  let bottom_left = {
    x: bottom.x - (right.x - left.x) / 2,
    y: bottom.y - (right.y - left.y) / 2,
    z: bottom.z - (right.z - left.z) / 2,
  }
  let bottom_right = {
    x: bottom.x + (right.x - left.x) / 2,
    y: bottom.y + (right.y - left.y) / 2,
    z: bottom.z + (right.z - left.z) / 2,
  }

  let min_x = Math.min(top_left.x, bottom_left.x)
  let max_x = Math.max(top_right.x, bottom_right.x)
  let min_y = Math.min(top_left.y, top_right.y)
  let max_y = Math.max(bottom_left.y, bottom_right.y)

  return {
    // top_left,
    // top_right,
    // bottom_left,
    // bottom_right,
    left: min_x,
    right: max_x,
    top: min_y,
    bottom: max_y,
  }
}
