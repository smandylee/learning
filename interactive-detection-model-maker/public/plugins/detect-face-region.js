let { detectFaceLandmarks } = await import('./face-landmarker.js')

// reference image: https://storage.googleapis.com/mediapipe-assets/documentation/mediapipe_face_landmark_fullsize.png
// reference code: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/face_landmarker/face_landmarks_connections.ts
const Index = {
  right_eyebrow_inner: 285,
  left_eyebrow_inner: 55,

  right_eye_inner: 133,
  left_eye_inner: 362,

  nose_middle: 1,

  // philtrum_top is also nose_bottom
  philtrum_top: 2,
  philtrum_middle: 164,

  jaw_middle: 152,

  upper_lip_top_middle: 0,
  upper_lip_bottom_middle: 13,

  lower_lip_top_middle: 14,
  lower_lip_bottom_middle: 17,

  outer_lip_right_middle: 61,
  outer_lip_left_middle: 291,

  right_cheek_outer: 138,
  left_cheek_outer: 367,

  // zygomatic bone (颧骨)
  right_zygomatic: 50,
  left_zygomatic: 280,

  jaw_bottom_middle: 152,
  right_jaw_outer: 172,
  left_jaw_outer: 397,
  jaw_top_middle: 18,
  nose_tip: 4,
  brow_bottom_middle: 8,
}

export async function detectMouth(image) {
  let result = await detectFaceLandmarks(image)
  let faceLandmarks = result.faceLandmarks[0]
  if (!faceLandmarks) {
    return
  }

  // the left-right is mirror because the user is facing the camera
  let inner_left = faceLandmarks[Index.right_zygomatic]
  let inner_right = faceLandmarks[Index.left_zygomatic]

  // add buffer to left/right
  let width_buffer_rate = 0.25
  let top_left = {
    x: inner_left.x - (inner_right.x - inner_left.x) * width_buffer_rate,
    y: inner_left.y - (inner_right.y - inner_left.y) * width_buffer_rate,
    z: inner_left.z - (inner_right.z - inner_left.z) * width_buffer_rate,
    visibility: inner_left.visibility,
  }
  let top_right = {
    x: inner_right.x + (inner_right.x - inner_left.x) * width_buffer_rate,
    y: inner_right.y + (inner_right.y - inner_left.y) * width_buffer_rate,
    z: inner_right.z + (inner_right.z - inner_left.z) * width_buffer_rate,
    visibility: inner_right.visibility,
  }

  let top_middle = {
    x: (top_right.x + top_left.x) / 2,
    y: (top_right.y + top_left.y) / 2,
    z: (top_right.z + top_left.z) / 2,
    visibility: (top_left.visibility + top_right.visibility) / 2,
  }

  let inner_bottom_middle = faceLandmarks[Index.jaw_middle]

  // add buffer to bottom
  let height_buffer_rate = 1 / 8
  let bottom_middle = {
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

  let bottom_left = {
    x: top_left.x + (bottom_middle.x - top_middle.x),
    y: top_left.y + (bottom_middle.y - top_middle.y),
    z: top_left.z + (bottom_middle.z - top_middle.z),
    visibility: (top_left.visibility + bottom_middle.visibility) / 2,
  }
  let bottom_right = {
    x: top_right.x + (bottom_middle.x - top_middle.x),
    y: top_right.y + (bottom_middle.y - top_middle.y),
    z: top_right.z + (bottom_middle.z - top_middle.z),
    visibility: (top_right.visibility + bottom_middle.visibility) / 2,
  }

  let min_x = Math.min(top_left.x, bottom_left.x)
  let max_x = Math.max(top_right.x, bottom_right.x)
  let min_y = Math.min(top_left.y, top_right.y)
  let max_y = Math.max(bottom_left.y, bottom_right.y)

  let left = min_x
  let top = min_y
  let width = max_x - min_x
  let height = max_y - min_y

  return {
    left,
    top,
    width,
    height,
  }
}

export async function detectThroat(image) {
  let result = await detectFaceLandmarks(image)
  let faceLandmarks = result.faceLandmarks[0]
  if (!faceLandmarks) {
    return
  }
  let jaw_down = faceLandmarks[Index.jaw_bottom_middle]
  let nose = faceLandmarks[Index.nose_tip]
  let brow = faceLandmarks[Index.brow_bottom_middle]
  let height = jaw_down.y - brow.y
  let left = faceLandmarks[Index.right_jaw_outer].x
  let right = faceLandmarks[Index.left_jaw_outer].x
  let width = right - left
  let top = faceLandmarks[Index.jaw_top_middle].y
  let bottom = top + height

  return {
    left,
    top,
    width,
    height,
  }
}

let detectors = {
  mouth: detectMouth,
  throat: detectThroat,
}

export function detectFaceRegion(region) {
  let detect = detectors[region]
  if (typeof detect !== 'function') {
    throw new Error(`unknown region: "${region}"`)
  }
  return detect
}
