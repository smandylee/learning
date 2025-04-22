let { detectFaceLandmarks } = await import('./face-landmarker.js')

// reference image: https://storage.googleapis.com/mediapipe-assets/documentation/mediapipe_face_landmark_fullsize.png
// reference code: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/face_landmarker/face_landmarks_connections.ts
const Index = {
  right_eyebrow_inner: 285,
  left_eyebrow_inner: 55,

  eyebrow_left_outer: 46,
  eyebrow_right_outer: 276,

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

  // nostril (鼻孔)
  right_nostril: 218,
  left_nostril: 438,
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

export async function detectJaw(image) {
  let result = await detectFaceLandmarks(image)
  let faceLandmarks = result.faceLandmarks[0]
  if (!faceLandmarks) {
    return
  }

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

  left = min_x
  top = min_y
  let width = max_x - min_x
  let height = max_y - min_y

  let inference_keypoints = [
    {
      x: (center.x - left) / width,
      y: (center.y - top) / height,
    },
  ]

  return {
    left,
    top,
    width,
    height,
    inference_keypoints,
  }
}

export async function detectNose(image) {
  let result = await detectFaceLandmarks(image)
  let faceLandmarks = result.faceLandmarks[0]
  if (!faceLandmarks) {
    return
  }

  // 获取鼻孔关键点
  let left_nostril = faceLandmarks[Index.left_nostril]
  let right_nostril = faceLandmarks[Index.right_nostril]
  let nose_tip = faceLandmarks[Index.nose_tip]

  // 计算鼻孔中心点
  let nostril_center = {
    x: (right_nostril.x + left_nostril.x) / 2,
    y: (right_nostril.y + left_nostril.y) / 2,
    z: (right_nostril.z + left_nostril.z) / 2,
  }

  // 计算鼻孔区域宽度和高度
  let width = Math.abs(left_nostril.x - right_nostril.x) * 2 // 增加一些宽度裕量
  let height = Math.abs(nose_tip.y - nostril_center.y) * 3 // 增加高度裕量

  // 计算区域左上角坐标
  let left = nostril_center.x - width / 2
  let top = nostril_center.y - height / 2

  // 计算推断关键点 - 左右鼻孔的相对位置
  let inference_keypoints = [
    {
      // 左鼻孔
      x: (left_nostril.x - left) / width,
      y: (left_nostril.y - top) / height,
      name: 'left_nostril',
    },
    {
      // 右鼻孔
      x: (right_nostril.x - left) / width,
      y: (right_nostril.y - top) / height,
      name: 'right_nostril',
    },
  ]

  return {
    left,
    top,
    width,
    height,
    inference_keypoints,
  }
}

export async function detectEyeBrow(image) {
  let result = await detectFaceLandmarks(image)
  let faceLandmarks = result.faceLandmarks[0]
  if (!faceLandmarks) {
    return
  }

  // 获取眉毛外侧关键点
  let left_eyebrow_outer = faceLandmarks[Index.eyebrow_left_outer]
  let right_eyebrow_outer = faceLandmarks[Index.eyebrow_right_outer]
  // 获取眉毛内侧关键点
  let left_eyebrow_inner = faceLandmarks[Index.left_eyebrow_inner]
  let right_eyebrow_inner = faceLandmarks[Index.right_eyebrow_inner]

  // 计算眉毛中心点
  let eyebrow_center = {
    x: (right_eyebrow_inner.x + left_eyebrow_inner.x) / 2,
    y: (right_eyebrow_inner.y + left_eyebrow_inner.y) / 2,
    z: (right_eyebrow_inner.z + left_eyebrow_inner.z) / 2,
  }

  // 计算眉毛区域宽度和高度
  let width = Math.abs(left_eyebrow_outer.x - right_eyebrow_outer.x) * 1.2 // 增加一些宽度裕量
  let height_range =
    Math.max(
      Math.abs(left_eyebrow_outer.y - left_eyebrow_inner.y),
      Math.abs(right_eyebrow_outer.y - right_eyebrow_inner.y),
    ) * 4 // 增加高度裕量

  // 计算区域左上角坐标
  let left = eyebrow_center.x - width / 2
  let top = eyebrow_center.y - height_range

  let height = height_range * 2

  // 计算推断关键点 - 左右眉毛外侧的相对位置
  let inference_keypoints = [
    {
      // 左眉毛外侧
      x: (left_eyebrow_outer.x - left) / width,
      y: (left_eyebrow_outer.y - top) / height,
      name: 'left_eyebrow_outer',
    },
    {
      // 右眉毛外侧
      x: (right_eyebrow_outer.x - left) / width,
      y: (right_eyebrow_outer.y - top) / height,
      name: 'right_eyebrow_outer',
    },
  ]

  return {
    left,
    top,
    width,
    height,
    inference_keypoints,
  }
}

let detectors = {
  mouth: detectMouth,
  throat: detectThroat,
  jaw: detectJaw,
  nose: detectNose,
  eyebrow: detectEyeBrow,
}

export function detectFaceRegion(region) {
  if (region === 'none') {
    return null
  }
  let detect = detectors[region]
  if (typeof detect !== 'function') {
    throw new Error(`unknown region: "${region}"`)
  }
  return detect
}
