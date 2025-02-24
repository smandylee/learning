import {
  FaceLandmarkerResult,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import {
  detectTongueLandmarks,
  TongueLandmarkerResult,
} from './tongue-landmarker'
import { getFaceBlendshape } from './face-landmarker'

let { abs } = Math

/* mouth openness */
/* 嘴巴开合 */
/* Open jaw wide */
export const OpenMouth = 1

/* jaw left */
/* 嘴巴左 */
export const JawLeft = 2

/* jaw right */
/* 嘴巴右 */
export const JawRight = 3

/* grin */
/* 咧嘴 */
/* Lip retraction */
export const Grin = 4

/* pout */
/* 撅嘴 */
/* Lip protrusion */
export const Pout = 5

/* frown */
/* 皱眉 */
/* Frowning */
export const Frown = 6

/* puff cheek */
/* 鼓腮 */
export const PuffCheek = 7

/* tongue Up */
/* 舌头向上 */
export const TongueUp = 8

/* tongue Down */
/* 舌头向下 */
export const TongueDown = 9

/* tongue Left */
/* 舌头左移 */
export const TongueLeft = 10

/* tongue Right */
/* 舌头右移 */
export const TongueRight = 11

export const DDK_Pa = 12

export type ActionId =
  | typeof OpenMouth
  | typeof JawLeft
  | typeof JawRight
  | typeof Grin
  | typeof Pout
  | typeof Frown
  | typeof PuffCheek
  | typeof TongueUp
  | typeof TongueDown
  | typeof TongueLeft
  | typeof TongueRight
  | typeof DDK_Pa

export function actionClassify(action_id: ActionId) {
  switch (action_id) {
    case TongueUp:
    case TongueDown:
    case TongueLeft:
    case TongueRight:
      return 'tongue' as const
    default:
      return 'face' as const
  }
}

export function calcActionScore(args: {
  action_id: ActionId
  faceLandmarkResult: FaceLandmarkerResult
  tongueLandmarkResult: TongueLandmarkerResult
}): { score: number; version: string } {
  let { action_id, faceLandmarkResult, tongueLandmarkResult } = args

  let upperLip = calcMidpoint(
    faceLandmarkResult.faceLandmarks[0][11],
    faceLandmarkResult.faceLandmarks[0][12],
  )
  let lowerLip = calcMidpoint(
    faceLandmarkResult.faceLandmarks[0][15],
    faceLandmarkResult.faceLandmarks[0][16],
  )
  let leftCheekDistance = calcDistance(
    faceLandmarkResult.faceLandmarks[0][291],
    faceLandmarkResult.faceLandmarks[0][367],
  )
  let rightCheekDistance = calcDistance(
    faceLandmarkResult.faceLandmarks[0][61],
    faceLandmarkResult.faceLandmarks[0][138],
  )
  let eyesDistance = calcDistance(
    faceLandmarkResult.faceLandmarks[0][33],
    faceLandmarkResult.faceLandmarks[0][263],
  )
  let eyeInnerDistance = calcDistance(
    faceLandmarkResult.faceLandmarks[0][243],
    faceLandmarkResult.faceLandmarks[0][362],
  )
  // the whole cheek part including left and right cheek
  let cheekDistance = calcDistance(
    faceLandmarkResult.faceLandmarks[0][367],
    faceLandmarkResult.faceLandmarks[0][138],
  )
  let mouthWidth = calcDistance(
    faceLandmarkResult.faceLandmarks[0][61],
    faceLandmarkResult.faceLandmarks[0][291],
  )
  let mouthHeight = calcDistance(
    faceLandmarkResult.faceLandmarks[0][0],
    faceLandmarkResult.faceLandmarks[0][17],
  )
  let insideMouthWidth = calcDistance(
    faceLandmarkResult.faceLandmarks[0][78],
    faceLandmarkResult.faceLandmarks[0][308],
  )
  let insideMouthHeight = calcDistance(
    faceLandmarkResult.faceLandmarks[0][13],
    faceLandmarkResult.faceLandmarks[0][14],
  )
  let mouthPiece = calcDistance(
    faceLandmarkResult.faceLandmarks[0][2],
    faceLandmarkResult.faceLandmarks[0][152],
  )

  // let lipDistance = calcDistance(
  //   faceLandmarkResult.faceLandmarks[0][0],
  //   faceLandmarkResult.faceLandmarks[0][17],
  // )

  let lipProtrusion = calcDistance(
    faceLandmarkResult.faceLandmarks[0][14],
    faceLandmarkResult.faceLandmarks[0][1],
  )

  let elbrowDistance = calcDistance(
    faceLandmarkResult.faceLandmarks[0][55],
    faceLandmarkResult.faceLandmarks[0][285],
  )

  let philtrumLength = calcDistance(
    faceLandmarkResult.faceLandmarks[0][2],
    faceLandmarkResult.faceLandmarks[0][0],
  )

  let jawLength = calcDistance(
    faceLandmarkResult.faceLandmarks[0][18],
    faceLandmarkResult.faceLandmarks[0][152],
  )

  let rightCheekSpace = calc3DPolygonArea([
    faceLandmarkResult.faceLandmarks[0][36],
    faceLandmarkResult.faceLandmarks[0][205],
    faceLandmarkResult.faceLandmarks[0][187],
    faceLandmarkResult.faceLandmarks[0][192],
    faceLandmarkResult.faceLandmarks[0][135],
    faceLandmarkResult.faceLandmarks[0][169],
    faceLandmarkResult.faceLandmarks[0][210],
    faceLandmarkResult.faceLandmarks[0][202],
    faceLandmarkResult.faceLandmarks[0][212],
    faceLandmarkResult.faceLandmarks[0][186],
    faceLandmarkResult.faceLandmarks[0][92],
    faceLandmarkResult.faceLandmarks[0][165],
    faceLandmarkResult.faceLandmarks[0][203],
  ])

  let leftCheekSpace = calc3DPolygonArea([
    faceLandmarkResult.faceLandmarks[0][423],
    faceLandmarkResult.faceLandmarks[0][426],
    faceLandmarkResult.faceLandmarks[0][322],
    faceLandmarkResult.faceLandmarks[0][410],
    faceLandmarkResult.faceLandmarks[0][287],
    faceLandmarkResult.faceLandmarks[0][422],
    faceLandmarkResult.faceLandmarks[0][430],
    faceLandmarkResult.faceLandmarks[0][434],
    faceLandmarkResult.faceLandmarks[0][416],
    faceLandmarkResult.faceLandmarks[0][411],
    faceLandmarkResult.faceLandmarks[0][425],
    faceLandmarkResult.faceLandmarks[0][266],
  ])

  switch (action_id) {
    case OpenMouth: {
      // mouth openness

      // TODO compare which way of calculation is better, in terms of robustness to varies angle and distance

      // mouth openness v1
      // use inside mouth height and mouthpiece(philtrum+mouth+jaw) length
      // let baseLength = (jawLength + philtrumLength) / 2

      // mouth openness v2
      // reference: https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation/2928266-mouthclose
      // let jawOpen = getFaceBlendshape(faceLandmarkResult, 'jawOpen')!
      // let mouthClose = getFaceBlendshape(faceLandmarkResult, 'mouthClose')!
      // let mouthOpen = jawOpen.score - mouthClose.score
      // let score = mouthOpen
      // let version = 'v2'

      // mouth openness v3
      // let score = insideMouthHeight / mouthPiece
      // let version = 'v3'

      // mouth openness v4
      // use the eye inne corner distance and mouth height
      let score = mouthHeight / eyeInnerDistance
      let version = 'v4'
      return { score, version }
    }
    case JawLeft: {
      // TODO detect the mouth left/right distortion
      // left and right distortion has same effect as the distortion degree in positive enlarge
      // use left cheek distance and right cheek distance

      // let score =
      //   rightCheekDistance > leftCheekDistance
      //     ? abs(rightCheekDistance - leftCheekDistance) / cheekDistance
      //     : 0
      // let version = 'v1'

      // score = abs(leftCheekDistance - rightCheekDistance) / cheekDistance
      // TODO detect mouth left/right
      // reference: https://medium.com/studio-neiro-ai/mediapipe-blendshape-coefficients-visualization-e01e6295c087

      // let jawLeft = getFaceBlendshape(faceLandmarkResult, 'jawLeft')!
      // let mouthLeft = getFaceBlendshape(faceLandmarkResult, 'mouthLeft')!
      // let score = jawLeft.score + mouthLeft.score
      // let version = 'v2'

      // jaw left v4
      // use the eye distance and the left jaw distance
      let score = leftCheekDistance / eyesDistance
      let version = 'v4'
      return { score, version }
    }
    case JawRight: {
      // TODO detect the mouth left/right distortion
      // left and right distortion has same effect as the distortion degree in positive enlarge
      // use left cheek distance and right cheek distance
      // let score =
      //   leftCheekDistance > rightCheekDistance
      //     ? abs(leftCheekDistance - rightCheekDistance) / cheekDistance
      //     : 0
      // let version = 'v1'

      // score = abs(leftCheekDistance - rightCheekDistance) / cheekDistance
      // TODO detect mouth left/right
      // reference: https://medium.com/studio-neiro-ai/mediapipe-blendshape-coefficients-visualization-e01e6295c087

      // let jawRight = getFaceBlendshape(faceLandmarkResult, 'jawRight')!
      // let mouthRight = getFaceBlendshape(faceLandmarkResult, 'mouthRight')!
      // let score = jawRight.score + mouthRight.score
      // let version = 'v2'

      // jaw right v4
      // use the eye distance and the right jaw distance
      let score = rightCheekDistance / eyesDistance
      let version = 'v4'
      return { score, version }
    }
    case Grin: {
      // TODO detect grin degree
      // use mouth width and cheek distance
      // let score = mouthWidth / cheekDistance
      // let version = 'v1'

      // grin v4
      // use the eye distance and the mouth width
      let score = mouthWidth / eyesDistance
      let version = 'v4'
      return { score, version }
    }
    case Pout: {
      // TODO detect pout degree
      // use inside mouth height and width, and mouth width and height
      // let score =
      //   1 - (insideMouthHeight * insideMouthWidth) / (mouthWidth * mouthHeight)
      // let version = 'v1'

      // let mouthPucker = getFaceBlendshape(faceLandmarkResult, 'mouthPucker')!
      // let score = mouthPucker.score
      // let version = 'v2'

      // pout v4
      // use the eye distance and the mouth height
      let score = lipProtrusion / eyesDistance
      let version = 'v4'
      return { score, version }
    }
    case Frown: {
      // let frown = getFaceBlendshape(faceLandmarkResult, 'browInnerUp')!
      // let score = 1 - frown.score
      // let version = 'v1'

      // frown v4
      // use the eye distance and the elbrow distance
      let score = eyeInnerDistance / elbrowDistance
      let version = 'v4'
      return { score, version }
    }

    case PuffCheek: {
      // let cheekPuff = getFaceBlendshape(faceLandmarkResult, 'cheekPuff')!
      // let score = cheekPuff.score
      // let version = 'v1'

      // let score = rightCheekSpace + leftCheekSpace
      // let version = 'v2'

      // puff cheek v4
      // use the eye distance and the cheek square
      let score = (rightCheekSpace + leftCheekSpace) / eyesDistance
      let version = 'v4'
      return { score, version }
    }
    case TongueUp: {
      // TODO detect tongue up
      let score = 0.5
      let version = 'dummy'
      return { score, version }
    }
    case TongueDown: {
      // TODO detect tongue down
      let score = 0.5
      let version = 'dummy'
      return { score, version }
    }
    case TongueLeft: {
      // TODO detect tongue left
      tongueLandmarkResult.tongue_landmarks[3]
      let score = 0.5
      let version = 'dummy'
      return { score, version }
    }
    case TongueRight: {
      // TODO detect tongue right
      let score = 0.5
      let version = 'dummy'
      return { score, version }
    }
    case DDK_Pa: {
      // TODO detect tongue right
      let score = 0.5
      let version = 'dummy'
      return { score, version }
    }
    default: {
      throw new Error(`Unknown action id: ${action_id}`)
    }
  }
}

function calcMidpoint(
  p1: NormalizedLandmark,
  p2: NormalizedLandmark,
): NormalizedLandmark {
  let x = (p1.x + p2.x) / 2
  let y = (p1.y + p2.y) / 2
  let z = (p1.z + p2.z) / 2
  let visibility = (p1.visibility + p2.visibility) / 2
  return { x, y, z, visibility }
}

function calcDistance(p1: NormalizedLandmark, p2: NormalizedLandmark) {
  let dx = p1.x - p2.x
  let dy = p1.y - p2.y
  let dz = p1.z - p2.z
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

// 添加计算多边形面积的函数
function calcPolygonArea(points: NormalizedLandmark[]) {
  // 使用 Shoelace 公式 (高斯面积公式) 计算多边形面积
  let area = 0
  let n = points.length

  // 至少需要3个点才能形成多边形
  if (n < 3) return 0

  for (let i = 0; i < n; i++) {
    let j = (i + 1) % n
    // 计算二维投影面积 (忽略 z 轴)
    area += points[i].x * points[j].y
    area -= points[j].x * points[i].y
  }

  // 取绝对值并除以2
  return Math.abs(area) / 2
}

// 如果需要计算3D空间中的面积，可以使用这个函数
function calc3DPolygonArea(points: NormalizedLandmark[]) {
  // 使用海伦公式计算3D空间中的多边形面积
  let area = 0
  let n = points.length

  if (n < 3) return 0

  // 将多边形分解为三角形
  for (let i = 1; i < n - 1; i++) {
    let a = calcDistance(points[0], points[i])
    let b = calcDistance(points[i], points[i + 1])
    let c = calcDistance(points[i + 1], points[0])

    // 海伦公式
    let s = (a + b + c) / 2
    let triangleArea = Math.sqrt(s * (s - a) * (s - b) * (s - c))

    area += triangleArea
  }

  return area
}

export type TongueKeyPoint = { x: number; y: number }
export type TongueKeyPoints = [
  tip_mid: TongueKeyPoint,
  tip_left: TongueKeyPoint,
  tip_right: TongueKeyPoint,
  root_mid: TongueKeyPoint,
  root_left: TongueKeyPoint,
  root_right: TongueKeyPoint,
]
export type TongueKeyPointsFrame = [
  timestamp: number,
  tongueKeyPoints: TongueKeyPoints,
]

/** range from 0 to 1 */
export type TongueScore = number

/** TODO calc degree of tongue up */
export function calcTongueUpScore(args: {
  tongueKeyPoints: TongueKeyPoints
}): TongueScore {
  let [tip_mid, tip_left, tip_right, root_mid, root_left, root_right] =
    args.tongueKeyPoints
  return 0.5
}

/** TODO calc degree of tongue down */
export function calcTongueDownScore(args: {
  tongueKeyPoints: TongueKeyPoints
}): TongueScore {
  let [tip_mid, tip_left, tip_right, root_mid, root_left, root_right] =
    args.tongueKeyPoints
  return 0.5
}

/** TODO calc degree of tongue left */
export function calcTongueLeftScore(args: {
  tongueKeyPoints: TongueKeyPoints
}): TongueScore {
  let [tip_mid, tip_left, tip_right, root_mid, root_left, root_right] =
    args.tongueKeyPoints
  return 0.5
}

/** TODO calc degree of tongue right */
export function calcTongueRightScore(args: {
  tongueKeyPoints: TongueKeyPoints
}): TongueScore {
  let [tip_mid, tip_left, tip_right, root_mid, root_left, root_right] =
    args.tongueKeyPoints
  return 0.5
}

/** TODO calc number of cycle and degree of left right swipe */
export function calcTongueLeftRightScore(args: {
  tongueKeyPointsFrames: TongueKeyPointsFrame[]
}): TongueScore {
  let score = 0.5
  for (let frame of args.tongueKeyPointsFrames) {
    let [timestamp, tongueKeyPoints] = frame
    let left_score = calcTongueLeftScore({ tongueKeyPoints })
    let right_score = calcTongueRightScore({ tongueKeyPoints })
    // TODO count cycle frequency and left right swipe degree
  }
  return score
}

/** TODO calc number of cycle and degree of up down swipe */
export function calcTongueUpDownScore(args: {
  tongueKeyPointsFrames: TongueKeyPointsFrame[]
}): TongueScore {
  let score = 0.5
  return score
}

/** TODO calc number of cycle and degree of up down left right swipe */
export function calcTongueRotateScore(args: {
  tongueKeyPointsFrames: TongueKeyPointsFrame[]
}): TongueScore {
  let score = 0.5
  return score
}
