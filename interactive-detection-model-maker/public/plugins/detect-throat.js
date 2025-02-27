let { detectFaceLandmarks } = await import('./face-landmarker.js')

export async function detectThroat(image) {
  let result = await detectFaceLandmarks(image)
  let faceLandmarks = result.faceLandmarks[0]
  if (!faceLandmarks) {
    return
  }
  // reference: https://storage.googleapis.com/mediapipe-assets/documentation/mediapipe_face_landmark_fullsize.png
  let jaw_down = faceLandmarks[152]
  let nose = faceLandmarks[4]
  let brow = faceLandmarks[8]
  let height = jaw_down.y - brow.y
  let left = faceLandmarks[172].x
  let right = faceLandmarks[397].x
  let width = right - left
  let top = faceLandmarks[18].y
  let bottom = top + height

  return {
    left,
    top,
    width,
    height,
  }
}
