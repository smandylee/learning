import {
  DrawingUtils,
  FaceLandmarkerResult,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import {
  detectTongueLandmarks,
  TongueLandmarkerResult,
} from './tongue-landmarker'
import { getFaceBlendshape } from './face-landmarker'
import { getCompletedActionIds } from './api/action'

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

/* Puff Cheek */
/* 鼓腮 */
export const PuffCheek = 7

/* Tongue Up */
/* 舌头向上 */
export const TongueUp = 8

/* Tongue Down */
/* 舌头向下 */
export const TongueDown = 9

/* Tongue Left */
/* 舌头左移 */
export const TongueLeft = 10

/* Tongue Right */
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

// reference image: https://storage.googleapis.com/mediapipe-assets/documentation/mediapipe_face_landmark_fullsize.png
// reference code: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/face_landmarker/face_landmarks_connections.ts
const Index = {
  right_eyebrow_inner: 285 as const,
  left_eyebrow_inner: 55 as const,

  right_eye_inner: 133 as const,
  left_eye_inner: 362 as const,

  nose_middle: 1 as const,

  // philtrum_top is also nose_bottom
  philtrum_top: 2 as const,
  philtrum_middle: 164 as const,

  jaw_middle: 152 as const,

  upper_lip_top_middle: 0 as const,
  upper_lip_bottom_middle: 13 as const,

  lower_lip_top_middle: 14 as const,
  lower_lip_bottom_middle: 17 as const,

  outer_lip_right_middle: 61 as const,
  outer_lip_left_middle: 291 as const,

  inner_mouth_left: 78 as const,
  inner_mouth_right: 308 as const,

  right_cheek_outer: 138 as const,
  left_cheek_outer: 367 as const,

  // zygomatic bone (颧骨)
  right_zygomatic: 50 as const,
  left_zygomatic: 280 as const,
}
export const FaceLandmarkerIndex = Index

const RegionIndex = {
  right_cheek: [36, 205, 187, 192, 135, 169, 210, 202, 212, 186, 92, 165, 203],
  left_cheek: [423, 426, 322, 410, 287, 422, 430, 434, 416, 411, 425, 266],
}
export const FaceLandmarkerRegionIndex = RegionIndex

export type ActionFormula = {
  action_id: ActionId
  version: string
  action_name:
    | 'Frowning'
    | 'Open jaw wide'
    | 'Jaw left'
    | 'Jaw right'
    | 'Lip protrusion'
    | 'Lip retraction'
    | 'Puff Cheek'
    | 'Tongue Up'
    | 'Tongue Down'
    | 'Tongue Left'
    | 'Tongue Right'
  description: string
  lines: Line[]
  calcScore(
    faceLandmarkResult: FaceLandmarkerResult,
    tongueLandmarkResult: TongueLandmarkerResult,
  ): number
}

export type Line = {
  name: string
  color?: string
  /**
   * Multiplier of normal line width (thickness),
   * 0.5: half size
   * 1.0: normal size
   * 2.0: double size
   */
  width?: number
  opacity?: number
  draw_sequence?: number //smaller number draw first
} & (
  | {
      segments: LineSegment[]
    }
  | {
      calc_lines(
        faceLandmarkResult: FaceLandmarkerResult,
        tongueLandmarkResult: TongueLandmarkerResult,
      ): [start: NormalizedLandmark, end: NormalizedLandmark][]
    }
)

export type LineSegment = [start: number, end: number]

export const ActionFormula = {
  // use inside mouth height and mouthpiece(philtrum+mouth+jaw) length
  // let baseLength = (jawLength + philtrumLength) / 2
  // open_mouth_v1: {
  //   action_id: OpenMouth,
  //   version: 'v1',
  //   action_name: 'Open jaw wide',
  //   description:
  //     'using the ratio of a inside mouth height and length of philtrum and length jaw',
  //   lines: [
  //     {
  //     name:'top bottom lip distance',
  //     segments:[[Index.upper_lip_top_middle,Index.lower_lip_bottom_middle]]
  //     },
  //     {
  //     name:'philtrum length',
  //     segments:[[Index.philtrum_middle,Index.upper_lip_top_middle]]
  //     },
  //     {
  //     name:'jaw length',
  //     segments:[[Index.lower_lip_bottom_middle,Index.jaw_middle]]
  //     }

  //     // [Index.upper_lip_top_middle, Index.lower_lip_bottom_middle],
  //     // [Index.left_eye_inner, Index.right_eye_inner],
  //   ],
  //   calcScore(faceLandmarkResult) {
  //     let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
  //     let mouthHeight = calcDistance(
  //       faceLandmarks[Index.upper_lip_top_middle],
  //       faceLandmarks[Index.lower_lip_bottom_middle],
  //     )
  //     let philtrumlength = calcDistance(
  //       faceLandmarks[Index.philtrum_middle],
  //       faceLandmarks[Index.upper_lip_top_middle],
  //     )
  //     let jawlength = calcDistance(
  //       faceLandmarks[Index.lower_lip_bottom_middle],
  //       faceLandmarks[Index.jaw_middle],
  //     )
  //     return mouthHeight / (philtrumlength + jawlength)
  //   },
  // },

  // v2 used faceBlendShape
  // open_mouth_v2: {},

  open_mouth_v3: {
    action_id: OpenMouth,
    version: 'v3',
    action_name: 'Open jaw wide',
    description:
      'using the ratio of a inside mouth height and distance between philtrum and jaw',
    lines: [
      {
        name: 'Inner Mouth Height',
        segments: [[Index.upper_lip_bottom_middle, Index.lower_lip_top_middle]],
        color: '#00FFFF',
        width: 2.5,
      },
      {
        name: 'Philtrum Top to Jaw Bottom Distance',
        segments: [[Index.philtrum_top, Index.jaw_middle]],
        color: '#FF0000',
        width: 1,
      },
      // [Index.upper_lip_top_middle, Index.lower_lip_bottom_middle],
      // [Index.left_eye_inner, Index.right_eye_inner],
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]

      let insideMouthHeight = calcDistance(
        faceLandmarks[Index.upper_lip_bottom_middle],
        faceLandmarks[Index.lower_lip_top_middle],
      )
      let philtrumTop_to_jawBottom = calcDistance(
        faceLandmarks[Index.philtrum_top],
        faceLandmarks[Index.jaw_middle],
      )

      return insideMouthHeight / philtrumTop_to_jawBottom
    },
  },

  open_mouth_v4: {
    action_id: OpenMouth,
    version: 'v4',
    action_name: 'Open jaw wide',
    description:
      'using the ratio of a mouth height and distance between inner eye corners',
    lines: [
      {
        name: 'mouth height',
        segments: [[Index.upper_lip_top_middle, Index.lower_lip_bottom_middle]],
      },
      {
        name: 'inner eye corner distance',
        segments: [[Index.left_eye_inner, Index.right_eye_inner]],
      },
      // [Index.upper_lip_top_middle, Index.lower_lip_bottom_middle],
      // [Index.left_eye_inner, Index.right_eye_inner],
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let outerMouthHeight = calcDistance(
        faceLandmarks[Index.upper_lip_top_middle],
        faceLandmarks[Index.lower_lip_bottom_middle],
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      return outerMouthHeight / innerEyeDistance
    },
  },
  // let score =
  //   rightCheekDistance > leftCheekDistance
  //     ? abs(rightCheekDistance - leftCheekDistance) / outerCheekDistance
  //     : 0
  jaw_left_v1: {
    action_id: JawLeft,
    version: 'v1',
    action_name: 'Jaw left',
    description:
      'when rightCheekDistance > leftCheekDistance using the ratio of absolute difference \
      between leftcheekdistance and rightcheekdistance \
      and cheekdistance',
    lines: [
      {
        name: 'left lip to left cheek outer distance',
        segments: [[Index.outer_lip_left_middle, Index.left_cheek_outer]],
        color: '#00FFFF',
        width: 2,
        draw_sequence: 1,
      },
      {
        name: 'right lip to right cheek outer distance',
        segments: [[Index.outer_lip_right_middle, Index.right_cheek_outer]],
        color: '#00FFFF',
        width: 2,
        draw_sequence: 2,
      },
      {
        name: 'cheek distance',
        segments: [[Index.left_cheek_outer, Index.right_cheek_outer]],
        color: '#FF0000',
        width: 1,
        draw_sequence: 3,
      },
      // [Index.outer_lip_left_middle, Index.left_cheek_outer],
      // [Index.left_eye_inner, Index.right_eye_inner],
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let rightCheekWidth = calcDistance(
        faceLandmarks[Index.outer_lip_right_middle],
        faceLandmarks[Index.right_cheek_outer],
      )
      let leftCheekWidth = calcDistance(
        faceLandmarks[Index.outer_lip_left_middle],
        faceLandmarks[Index.left_cheek_outer],
      )
      let outerCheekDistance = calcDistance(
        faceLandmarks[Index.left_cheek_outer],
        faceLandmarks[Index.right_cheek_outer],
      )

      if (rightCheekWidth > leftCheekWidth)
        return abs(rightCheekWidth - leftCheekWidth) / outerCheekDistance
      else return 0
    },
  },
  jaw_right_v1: {
    action_id: JawRight,
    version: 'v1',
    action_name: 'Jaw right',
    description:
      'when leftCheekDistance>rightCheekDistance using the ratio of absolute difference \
      between leftcheekdistance and rightcheekdistance \
      and cheekdistance',
    lines: [
      {
        name: 'left lip to left cheek outer distance',
        segments: [[Index.outer_lip_left_middle, Index.left_cheek_outer]],
        color: '#00FFFF',
        width: 2,
        draw_sequence: 1,
      },
      {
        name: 'right lip to right cheek outer distance',
        segments: [[Index.outer_lip_right_middle, Index.right_cheek_outer]],
        color: '#00FFFF',
        width: 2,
        draw_sequence: 2,
      },
      {
        name: 'cheek distance',
        segments: [[Index.left_cheek_outer, Index.right_cheek_outer]],
        color: '#FF0000',
        width: 1,
        draw_sequence: 3,
      },
      // [Index.outer_lip_left_middle, Index.left_cheek_outer],
      // [Index.left_eye_inner, Index.right_eye_inner],
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let rightCheekDistance = calcDistance(
        faceLandmarks[Index.outer_lip_right_middle],
        faceLandmarks[Index.right_cheek_outer],
      )
      let leftCheekDistance = calcDistance(
        faceLandmarks[Index.outer_lip_left_middle],
        faceLandmarks[Index.left_cheek_outer],
      )
      let outerCheekDistance = calcDistance(
        faceLandmarks[Index.left_cheek_outer],
        faceLandmarks[Index.right_cheek_outer],
      )

      if (leftCheekDistance > rightCheekDistance)
        return abs(rightCheekDistance - leftCheekDistance) / outerCheekDistance
      else return 0
    },
  },
  jaw_left_v4: {
    action_id: JawLeft,
    version: 'v4',
    action_name: 'Jaw left',
    description:
      'using the ratio of a left cheek width and distance between inner eye corners',
    lines: [
      {
        name: 'left lip to cheek outer distance',
        segments: [[Index.outer_lip_left_middle, Index.left_cheek_outer]],
        color: '#00FFFF',
      },
      {
        name: 'inner eye corner distance',
        segments: [[Index.left_eye_inner, Index.right_eye_inner]],
        color: '#00FFFF',
      },
      // [Index.outer_lip_left_middle, Index.left_cheek_outer],
      // [Index.left_eye_inner, Index.right_eye_inner],
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let leftCheekWidth = calcDistance(
        faceLandmarks[Index.outer_lip_left_middle],
        faceLandmarks[Index.left_cheek_outer],
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      return leftCheekWidth / innerEyeDistance
    },
  },
  jaw_right_v4: {
    action_id: JawRight,
    version: 'v4',
    action_name: 'Jaw right',
    description:
      'using the ratio of a right cheek width and distance between inner eye corners',
    lines: [
      {
        name: 'right lip to cheek outer distance',
        segments: [[Index.outer_lip_right_middle, Index.right_cheek_outer]],
        color: '#00FFFF',
      },
      {
        name: 'inner eye corner distance',
        segments: [[Index.left_eye_inner, Index.right_eye_inner]],
        color: '#00FFFF',
      },
      // [Index.outer_lip_right_middle, Index.right_cheek_outer],
      // [Index.left_eye_inner, Index.right_eye_inner],
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let rightCheekWidth = calcDistance(
        faceLandmarks[Index.outer_lip_right_middle],
        faceLandmarks[Index.right_cheek_outer],
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      return rightCheekWidth / innerEyeDistance
    },
  },
  jaw_left_v5: {
    action_id: JawLeft,
    version: 'v5',
    action_name: 'Jaw left',
    description:
      'using the ratio of a upside-down isosceles triangle (等腰三角形) of inner eye corners and jaw middle point',
    lines: [
      {
        name: 'left eye inner to jaw middle distance',
        segments: [[Index.left_eye_inner, Index.jaw_middle]],
        color: '#00FFFF',
      },
      {
        name: 'right eye inner to jaw middle distance',
        segments: [[Index.right_eye_inner, Index.jaw_middle]],
        color: '#00FFFF',
      },
      // [Index.left_eye_inner, Index.jaw_middle],
      // [Index.right_eye_inner, Index.jaw_middle],
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let leftLength = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.jaw_middle],
      )
      let rightLength = calcDistance(
        faceLandmarks[Index.right_eye_inner],
        faceLandmarks[Index.jaw_middle],
      )
      return rightLength / leftLength
    },
  },
  jaw_right_v5: {
    action_id: JawRight,
    version: 'v5',
    action_name: 'Jaw right',
    description:
      'using the ratio of a upside-down isosceles triangle (等腰三角形) of inner eye corners and jaw middle point',
    lines: [
      {
        name: 'left eye inner to jaw middle distance',
        segments: [[Index.left_eye_inner, Index.jaw_middle]],
        color: '#00FFFF',
      },
      {
        name: 'right eye inner to jaw middle distance',
        segments: [[Index.right_eye_inner, Index.jaw_middle]],
        color: '#00FFFF',
      },
      // [Index.left_eye_inner, Index.jaw_middle],
      // [Index.right_eye_inner, Index.jaw_middle],
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let leftLength = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.jaw_middle],
      )
      let rightLength = calcDistance(
        faceLandmarks[Index.right_eye_inner],
        faceLandmarks[Index.jaw_middle],
      )
      return leftLength / rightLength
    },
  },

  // let score = mouthWidth / outerCheekDistance
  // let version = 'v1'
  lip_retraction_v1: {
    action_id: Grin,
    version: 'v1',
    action_name: 'Lip retraction',
    description: 'use the cheek distance and the mouth width',
    lines: [
      {
        name: 'cheek distance',
        segments: [[Index.left_cheek_outer, Index.right_cheek_outer]],
        color: '#00FFFF',
        width: 1,
      },
      {
        name: 'mouth width',
        segments: [[Index.outer_lip_left_middle, Index.outer_lip_right_middle]],
        color: '#FF0000',
        width: 2,
      },
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let outerCheekDistance = calcDistance(
        faceLandmarks[Index.left_cheek_outer],
        faceLandmarks[Index.right_cheek_outer],
      )
      let mouthWidth = calcDistance(
        faceLandmarks[Index.outer_lip_left_middle],
        faceLandmarks[Index.outer_lip_right_middle],
      )
      return mouthWidth / outerCheekDistance
    },
  },

  // use the eye distance and the mouth width
  //let score = mouthWidth / innerEyeDistance
  lip_retraction_v4: {
    action_id: Grin,
    version: 'v4',
    action_name: 'Lip retraction',
    description: 'use the eye distance and the mouth width',
    lines: [
      {
        name: 'inner eye corner distance',
        segments: [[Index.left_eye_inner, Index.right_eye_inner]],
        color: '#FF0000',
      },
      {
        name: 'mouth width',
        segments: [[Index.outer_lip_left_middle, Index.outer_lip_right_middle]],
        color: '#FF0000',
      },
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let mouthWidth = calcDistance(
        faceLandmarks[Index.outer_lip_left_middle],
        faceLandmarks[Index.outer_lip_right_middle],
      )
      return mouthWidth / innerEyeDistance
    },
  },

  // let score =
  //   1 - (insideMouthHeight * insideMouthWidth) / (mouthWidth * mouthHeight)
  // let version = 'v1'
  lip_protrusion_v1: {
    action_id: Pout,
    version: 'v1',
    action_name: 'Lip protrusion',
    description:
      'use the ratio between inside mouth width*inside mouth height and mouth width* mouth height',
    lines: [
      {
        name: 'Inner Mouth Height',
        segments: [[Index.upper_lip_bottom_middle, Index.lower_lip_top_middle]],
        color: '#FF0000',
        width: 2.5,
        draw_sequence: 3,
      },
      {
        name: 'Inner Mouth Width',
        segments: [[Index.inner_mouth_left, Index.inner_mouth_right]],
        color: '#FF0000',
        width: 2.5,
        draw_sequence: 4,
      },
      {
        name: 'Mouth Height',
        segments: [[Index.upper_lip_top_middle, Index.lower_lip_bottom_middle]],
        color: '#00FFFF',
        width: 1,
        draw_sequence: 1,
      },
      {
        name: 'Mouth Width',
        segments: [[Index.outer_lip_right_middle, Index.outer_lip_left_middle]],
        color: '#00FFFF',
        width: 1,
        draw_sequence: 2,
      },
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let innerMouthHeight = calcDistance(
        faceLandmarks[Index.upper_lip_bottom_middle],
        faceLandmarks[Index.lower_lip_top_middle],
      )
      let innerMouthWidth = calcDistance(
        faceLandmarks[Index.inner_mouth_left],
        faceLandmarks[Index.inner_mouth_right],
      )
      let outerMouthHeight = calcDistance(
        faceLandmarks[Index.upper_lip_top_middle],
        faceLandmarks[Index.lower_lip_bottom_middle],
      )
      let outerMouthWidth = calcDistance(
        faceLandmarks[Index.outer_lip_right_middle],
        faceLandmarks[Index.outer_lip_left_middle],
      )

      return (
        1 -
        (innerMouthHeight * innerMouthWidth) /
          (outerMouthHeight * outerMouthWidth)
      )
    },
  },

  // pout v4
  // use the eye distance and lipProtrusion
  lip_protrusion_v4: {
    action_id: Pout,
    version: 'v4',
    action_name: 'Lip protrusion',
    description:
      'use the inner eye distance and the distance between upper lip to nose middle',
    lines: [
      {
        name: 'inner eye corner distance',
        segments: [[Index.left_eye_inner, Index.right_eye_inner]],
        color: '#00FFFF',
      },
      {
        name: 'upper lip to nose distance',
        segments: [[Index.upper_lip_top_middle, Index.nose_middle]],
        color: '#00FFFF',
      },
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let lip2noseDistance = calcDistance(
        faceLandmarks[Index.upper_lip_top_middle],
        faceLandmarks[Index.nose_middle],
      )
      return lip2noseDistance / innerEyeDistance
    },
  },

  // use the eye distance and the elbrow distance
  frown_v4: {
    action_id: Frown,
    version: 'v4',
    action_name: 'Frowning',
    description: 'use the eye distance and the eyebrow distance',
    lines: [
      {
        name: 'inner eye corner distance',
        segments: [[Index.left_eye_inner, Index.right_eye_inner]],
        color: '#00FFFF',
      },
      {
        name: 'eyebrow distance',
        segments: [[Index.right_eyebrow_inner, Index.left_eyebrow_inner]],
        color: '#00FFFF',
      },
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let eyebrowDistance = calcDistance(
        faceLandmarks[Index.right_eyebrow_inner],
        faceLandmarks[Index.left_eyebrow_inner],
      )
      return innerEyeDistance / eyebrowDistance
    },
  },

  puff_cheek_v2: {
    action_id: PuffCheek,
    version: 'v2',
    action_name: 'Puff Cheek',
    description: 'using the sum of surface area of left and right cheek',
    lines: [
      {
        name: 'Right Cheek Region',
        segments: expand3DPolygonLines(RegionIndex.right_cheek),
        color: '#00FFFF',
      },
      {
        name: 'Left Cheek Region',
        segments: expand3DPolygonLines(RegionIndex.left_cheek),
        color: '#00FFFF',
      },
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]

      let rightCheekPoints = RegionIndex.right_cheek.map(
        index => faceLandmarks[index],
      )
      let leftCheekPoints = RegionIndex.left_cheek.map(
        index => faceLandmarks[index],
      )

      let rightCheekArea = calc3DPolygonArea(rightCheekPoints)
      let leftCheekArea = calc3DPolygonArea(leftCheekPoints)

      return rightCheekArea + leftCheekArea
    },
  },
  // puff cheek v4
  // use the eye distance and the cheek square
  // let score = (rightCheekSpace + leftCheekSpace) / innerEyeDistance
  puff_cheek_v4: {
    action_id: PuffCheek,
    version: 'v4',
    action_name: 'Puff Cheek',
    description:
      'using the  sum of surface area of left and right cheek  divided by inner eye distance',
    lines: [
      {
        name: 'Right Cheek Region',
        segments: expand3DPolygonLines(RegionIndex.right_cheek),
        color: '#00FFFF',
      },
      {
        name: 'Left Cheek Region',
        segments: expand3DPolygonLines(RegionIndex.left_cheek),
        color: '#00FFFF',
      },
      {
        name: 'inner eye corner distance',
        segments: [[Index.left_eye_inner, Index.right_eye_inner]],
        color: '#00FFFF',
      },
    ],
    calcScore(faceLandmarkResult) {
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]

      let rightCheekPoints = RegionIndex.right_cheek.map(
        index => faceLandmarks[index],
      )
      let leftCheekPoints = RegionIndex.left_cheek.map(
        index => faceLandmarks[index],
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let rightCheekArea = calc3DPolygonArea(rightCheekPoints)
      let leftCheekArea = calc3DPolygonArea(leftCheekPoints)

      return (rightCheekArea + leftCheekArea) / innerEyeDistance
    },
  },

  tongue_left_v0: {
    action_id: TongueLeft,
    version: 'v0',
    action_name: 'Tongue Left',
    description:
      '1) crop the mouth region using facial landmark, 2) detect the tongue keypoints, 3) calculate the tip of tongue and lip left/right edge position',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          let [
            left_tip, // point-1
            middle_tip, // point-2
            right_tip, // point-3
            right_root, // point-4
            middle_root, // point-5
            left_root, // point-6
          ] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          console.log({
            left_tip,
            middle_tip,
            right_tip,
            right_root,
            middle_root,
            left_root,
          })

          return [
            /* tip */
            [left_tip, middle_tip],
            [middle_tip, right_tip],
            /* root */
            [left_root, middle_root],
            [middle_root, right_root],
            /* connect tip and root */
            [middle_tip, middle_root],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // check faceLandmarkResult
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // check tongueLandmarkResult
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // check keypoints
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length === 0)
        return 0

      let [
        left_tip, // point-1
        middle_tip, // point-2
        right_tip, // point-3
        right_root, // point-4
        middle_root, // point-5
        left_root, // point-6
      ] = tongueLandmarks.keypoints.map(
        (point): NormalizedLandmark => ({
          x: point.x,
          y: point.y,
          z: 0,
          visibility: 0,
        }),
      )

      let tip = middle_tip.x
      let root = middle_root.x

      return root - tip
    },
  },

  tongue_left_t1: {
    action_id: TongueLeft,
    version: 't1',
    action_name: 'Tongue Left',
    description:
      'Calculate the ratio of the distance from tongue tip to right inner eye corner divided by the distance between both inner eye corners to evaluate tongue leftward movement',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Connect tongue tip to right inner eye corner
          let right_eye_inner = faceLandmarks[Index.right_eye_inner]
          let left_eye_inner = faceLandmarks[Index.left_eye_inner]

          return [
            /* tip */
            [middle_tip, middle_tip],
            /* tongue tip to right inner eye */
            [middle_tip, right_eye_inner],
            /* right inner eye to left inner eye */
            [right_eye_inner, left_eye_inner],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }

      // Get right inner eye corner
      let right_eye_inner = faceLandmarks[Index.right_eye_inner]

      // Get left inner eye corner
      let left_eye_inner = faceLandmarks[Index.left_eye_inner]

      // Calculate distance from tongue tip to right inner eye corner
      let tongue_to_eye_distance = calcDistance(middle_tip, right_eye_inner)

      // Calculate distance between both inner eye corners
      let eye_to_eye_distance = calcDistance(right_eye_inner, left_eye_inner)

      // Calculate ratio as score
      // Note: You may need to adjust this calculation method, such as taking the inverse or applying other transformations,
      // depending on how you want the score to change
      return tongue_to_eye_distance / eye_to_eye_distance
    },
  },

  tongue_right_t1: {
    action_id: TongueRight,
    version: 't1',
    action_name: 'Tongue Right',
    description:
      'Calculate the ratio of the distance from tongue tip to left inner eye corner divided by the distance between both inner eye corners to evaluate tongue rightward movement',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Connect tongue tip to left inner eye corner
          let left_eye_inner = faceLandmarks[Index.left_eye_inner]
          let right_eye_inner = faceLandmarks[Index.right_eye_inner]
          return [
            /* tip */
            [middle_tip, middle_tip],
            /* tongue tip to left inner eye */
            [middle_tip, left_eye_inner],
            /* left inner eye to right inner eye */
            [left_eye_inner, right_eye_inner],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }

      // Get left inner eye corner
      let left_eye_inner = faceLandmarks[Index.left_eye_inner]

      // Get right inner eye corner
      let right_eye_inner = faceLandmarks[Index.right_eye_inner]

      // Calculate distance from tongue tip to left inner eye corner
      let tongue_to_eye_distance = calcDistance(middle_tip, left_eye_inner)

      // Calculate distance between both inner eye corners
      let eye_to_eye_distance = calcDistance(right_eye_inner, left_eye_inner)

      // Calculate ratio as score
      // Note: You may need to adjust this calculation method, such as taking the inverse or applying other transformations,
      // depending on how you want the score to change
      return tongue_to_eye_distance / eye_to_eye_distance
    },
  },

  tongue_up_t2: {
    action_id: TongueUp,
    version: 't2',
    action_name: 'Tongue Up',
    description:
      'Calculate the ratio of the distance from tongue tip to the midpoint between both inner eye corners divided by the distance between both inner eye corners to evaluate tongue upward movement',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Get inner eye corners
          let right_eye_inner = faceLandmarks[Index.right_eye_inner]
          let left_eye_inner = faceLandmarks[Index.left_eye_inner]

          // Calculate midpoint between inner eye corners
          let eyes_midpoint = calcMidpoint(right_eye_inner, left_eye_inner)

          return [
            /* tip */
            [middle_tip, middle_tip],
            /* tongue tip to eyes midpoint */
            [middle_tip, eyes_midpoint],
            /* inner eye corners connection */
            [right_eye_inner, left_eye_inner],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }

      // Get inner eye corners
      let right_eye_inner = faceLandmarks[Index.right_eye_inner]
      let left_eye_inner = faceLandmarks[Index.left_eye_inner]

      // Calculate midpoint between inner eye corners
      let eyes_midpoint = calcMidpoint(right_eye_inner, left_eye_inner)

      // Calculate distance from tongue tip to eyes midpoint
      let tongue_to_midpoint_distance = calcDistance(middle_tip, eyes_midpoint)

      // Calculate distance between both inner eye corners
      let eye_to_eye_distance = calcDistance(right_eye_inner, left_eye_inner)

      // Calculate ratio as score
      // Note: You may need to adjust this calculation method, such as taking the inverse or applying other transformations,
      // depending on how you want the score to change
      return tongue_to_midpoint_distance / eye_to_eye_distance
    },
  },

  tongue_down_t2: {
    action_id: TongueDown,
    version: 't2',
    action_name: 'Tongue Down',
    description:
      'Calculate the ratio of the distance from tongue tip to the midpoint between both inner eye corners divided by the distance between both inner eye corners to evaluate tongue downward movement',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Get inner eye corners
          let right_eye_inner = faceLandmarks[Index.right_eye_inner]
          let left_eye_inner = faceLandmarks[Index.left_eye_inner]

          // Calculate midpoint between inner eye corners
          let eyes_midpoint = calcMidpoint(right_eye_inner, left_eye_inner)

          return [
            /* tip */
            [middle_tip, middle_tip],
            /* tongue tip to eyes midpoint */
            [middle_tip, eyes_midpoint],
            /* inner eye corners connection */
            [right_eye_inner, left_eye_inner],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }

      // Get inner eye corners
      let right_eye_inner = faceLandmarks[Index.right_eye_inner]
      let left_eye_inner = faceLandmarks[Index.left_eye_inner]

      // Calculate midpoint between inner eye corners
      let eyes_midpoint = calcMidpoint(right_eye_inner, left_eye_inner)

      // Calculate distance from tongue tip to eyes midpoint
      let tongue_to_midpoint_distance = calcDistance(middle_tip, eyes_midpoint)

      // Calculate distance between both inner eye corners
      let eye_to_eye_distance = calcDistance(right_eye_inner, left_eye_inner)

      // Calculate ratio as score
      // For tongue down, we want a higher score when the tongue is lower
      // So we might need to adjust this calculation
      return tongue_to_midpoint_distance / eye_to_eye_distance
    },
  },

  tongue_left_t2: {
    action_id: TongueLeft,
    version: 't2',
    action_name: 'Tongue Left',
    description:
      'Calculate the ratio of the distance from tongue tip to the midpoint between both inner eye corners divided by the distance between both inner eye corners to evaluate tongue leftward movement',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Get inner eye corners
          let right_eye_inner = faceLandmarks[Index.right_eye_inner]
          let left_eye_inner = faceLandmarks[Index.left_eye_inner]

          // Calculate midpoint between inner eye corners
          let eyes_midpoint = calcMidpoint(right_eye_inner, left_eye_inner)

          return [
            /* tip */
            [middle_tip, middle_tip],
            /* tongue tip to eyes midpoint */
            [middle_tip, eyes_midpoint],
            /* inner eye corners connection */
            [right_eye_inner, left_eye_inner],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }

      // Get inner eye corners
      let right_eye_inner = faceLandmarks[Index.right_eye_inner]
      let left_eye_inner = faceLandmarks[Index.left_eye_inner]

      // Calculate midpoint between inner eye corners
      let eyes_midpoint = calcMidpoint(right_eye_inner, left_eye_inner)

      // Calculate distance from tongue tip to eyes midpoint
      let tongue_to_midpoint_distance = calcDistance(middle_tip, eyes_midpoint)

      // Calculate distance between both inner eye corners
      let eye_to_eye_distance = calcDistance(right_eye_inner, left_eye_inner)

      // Calculate ratio as score
      return tongue_to_midpoint_distance / eye_to_eye_distance
    },
  },

  tongue_right_t2: {
    action_id: TongueRight,
    version: 't2',
    action_name: 'Tongue Right',
    description:
      'Calculate the ratio of the distance from tongue tip to the midpoint between both inner eye corners divided by the distance between both inner eye corners to evaluate tongue rightward movement',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Get inner eye corners
          let right_eye_inner = faceLandmarks[Index.right_eye_inner]
          let left_eye_inner = faceLandmarks[Index.left_eye_inner]

          // Calculate midpoint between inner eye corners
          let eyes_midpoint = calcMidpoint(right_eye_inner, left_eye_inner)

          return [
            /* tip */
            [middle_tip, middle_tip],
            /* tongue tip to eyes midpoint */
            [middle_tip, eyes_midpoint],
            /* inner eye corners connection */
            [right_eye_inner, left_eye_inner],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }

      // Get inner eye corners
      let right_eye_inner = faceLandmarks[Index.right_eye_inner]
      let left_eye_inner = faceLandmarks[Index.left_eye_inner]

      // Calculate midpoint between inner eye corners
      let eyes_midpoint = calcMidpoint(right_eye_inner, left_eye_inner)

      // Calculate distance from tongue tip to eyes midpoint
      let tongue_to_midpoint_distance = calcDistance(middle_tip, eyes_midpoint)

      // Calculate distance between both inner eye corners
      let eye_to_eye_distance = calcDistance(right_eye_inner, left_eye_inner)

      // Calculate ratio as score
      return tongue_to_midpoint_distance / eye_to_eye_distance
    },
  },

  tongue_left_t3: {
    action_id: TongueLeft,
    version: 't3',
    action_name: 'Tongue Left',
    description:
      'Calculate tongue leftward movement using a combination of tongue tip position relative to mouth corners and inner eye corners',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Get inner eye corners
          let right_eye_inner = faceLandmarks[Index.right_eye_inner]
          let left_eye_inner = faceLandmarks[Index.left_eye_inner]

          // Get mouth corners
          let mouth_left = faceLandmarks[Index.outer_lip_left_middle]
          let mouth_right = faceLandmarks[Index.outer_lip_right_middle]

          // Calculate midpoint between mouth corners
          let mouth_midpoint = calcMidpoint(mouth_left, mouth_right)

          return [
            /* tip */
            [middle_tip, mouth_midpoint],
            /* reference lines */
            [mouth_left, mouth_right],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }
      // Get mouth corners
      let mouth_left = faceLandmarks[Index.outer_lip_left_middle]
      let mouth_right = faceLandmarks[Index.outer_lip_right_middle]

      // Calculate midpoint between mouth corners
      let mouth_midpoint = calcMidpoint(mouth_left, mouth_right)

      // Calculate horizontal distance from tongue tip to mouth midpoint
      let offset = calcDistance(middle_tip, mouth_midpoint)

      // Calculate mouth width as reference
      let mouth_midpoint_to_edge_distance = calcDistance(
        mouth_midpoint,
        mouth_right,
      )

      // Normalize horizontal offset by average of mouth width and eye distance
      // Negative value means tongue is to the left of mouth midpoint
      let normalized_offset = offset / mouth_midpoint_to_edge_distance

      // For left movement, we want a positive score when tongue moves left (negative offset)
      // So we negate the normalized offset and apply a scaling factor
      return -normalized_offset * 2
    },
  },

  tongue_right_t3: {
    action_id: TongueRight,
    version: 't3',
    action_name: 'Tongue Right',
    description:
      'Calculate tongue rightward movement using a combination of tongue tip position relative to mouth corners and inner eye corners',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Get mouth corners
          let mouth_left = faceLandmarks[Index.outer_lip_left_middle]
          let mouth_right = faceLandmarks[Index.outer_lip_right_middle]

          // Calculate midpoint between mouth corners
          let mouth_midpoint = calcMidpoint(mouth_left, mouth_right)

          return [
            /* tip */
            [middle_tip, mouth_midpoint],
            /* reference lines */
            [mouth_left, mouth_midpoint],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }
      // Get mouth corners
      let mouth_left = faceLandmarks[Index.outer_lip_left_middle]
      let mouth_right = faceLandmarks[Index.outer_lip_right_middle]

      // Calculate midpoint between mouth corners
      let mouth_midpoint = calcMidpoint(mouth_left, mouth_right)

      // Calculate horizontal distance from tongue tip to mouth midpoint
      let offset = calcDistance(middle_tip, mouth_midpoint)

      // Calculate mouth width as reference
      let mouth_midpoint_to_edge_distance = calcDistance(
        mouth_midpoint,
        mouth_left,
      )

      // Normalize horizontal offset by average of mouth width and eye distance
      // Positive value means tongue is to the right of mouth midpoint
      let normalized_offset = offset / mouth_midpoint_to_edge_distance

      // For right movement, we want a positive score when tongue moves right (positive offset)
      // So we directly use the normalized offset with a scaling factor
      return normalized_offset * 2
    },
  },

  tongue_up_t3: {
    action_id: TongueUp,
    version: 't3',
    action_name: 'Tongue Up',
    description:
      'Calculate tongue upward movement using a combination of tongue tip position relative to mouth corners and inner eye corners',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Get mouth corners and lips
          let mouth_left = faceLandmarks[Index.outer_lip_left_middle]
          let mouth_right = faceLandmarks[Index.outer_lip_right_middle]
          // Calculate midpoint between mouth corners
          let mouth_midpoint = calcMidpoint(mouth_left, mouth_right)

          let lower_lip = faceLandmarks[Index.lower_lip_bottom_middle]

          return [
            /* tip */
            [middle_tip, mouth_midpoint],
            /* reference lines */
            [lower_lip, mouth_midpoint],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }

      // Get lips
      let lower_lip = faceLandmarks[Index.lower_lip_bottom_middle]
      let mouth_left = faceLandmarks[Index.outer_lip_left_middle]
      let mouth_right = faceLandmarks[Index.outer_lip_right_middle]

      let mouth_midpoint = calcMidpoint(mouth_left, mouth_right)

      // Calculate vertical distance from tongue tip to lip midpoint
      // Negative value means tongue is above lip midpoint
      let offset = calcDistance(middle_tip, mouth_midpoint)

      // Calculate mouth height as reference
      let mouth_height = calcDistance(lower_lip, mouth_midpoint)

      // Normalize vertical offset by average of mouth height and eye distance
      let normalized_offset = offset / mouth_height

      // For up movement, we want a positive score when tongue moves up (negative offset)
      // So we negate the normalized offset and apply a scaling factor
      return -normalized_offset * 3
    },
  },

  tongue_down_t3: {
    action_id: TongueDown,
    version: 't3',
    action_name: 'Tongue Down',
    description:
      'Calculate tongue downward movement using a combination of tongue tip position relative to mouth corners and inner eye corners',
    lines: [
      {
        name: 'mouth',
        opacity: 0.5,
        width: 0.5,
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let { top_left, top_right, bottom_left, bottom_right } =
            cropMouthRegion(faceLandmarks)

          return [
            [top_left, top_right],
            [bottom_left, bottom_right],
            [top_left, bottom_left],
            [top_right, bottom_right],
          ]
        },
      },
      {
        name: 'tongue',
        opacity: 1,
        width: 0.8,
        color: '#FF0000',
        calc_lines(faceLandmarkResult, tongueLandmarkResult) {
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          if (!faceLandmarks) return []

          let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]
          if (!tongueLandmarks) return []

          // Ensure keypoints exist and have enough points
          if (
            !tongueLandmarks.keypoints ||
            tongueLandmarks.keypoints.length < 6
          ) {
            return []
          }

          let [middle_tip] = tongueLandmarks.keypoints.map(
            (point): NormalizedLandmark => ({
              x: point.x,
              y: point.y,
              z: 0,
              visibility: 0,
            }),
          )

          // Get mouth corners and lips
          let mouth_left = faceLandmarks[Index.outer_lip_left_middle]
          let mouth_right = faceLandmarks[Index.outer_lip_right_middle]
          let upper_lip = faceLandmarks[Index.upper_lip_top_middle]
          // Calculate midpoint between mouth corners
          let mouth_midpoint = calcMidpoint(mouth_left, mouth_right)

          return [
            /* tip */
            [middle_tip, mouth_midpoint],
            /* reference lines */
            [upper_lip, mouth_midpoint],
          ]
        },
      },
    ],
    calcScore(faceLandmarkResult, tongueLandmarkResult) {
      // Check if facial landmarks exist
      if (!faceLandmarkResult?.faceLandmarks?.[0]) return 0

      // Check if tongue landmarks exist
      if (!tongueLandmarkResult?.tongue_landmarks?.[0]) return 0

      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      let tongueLandmarks = tongueLandmarkResult.tongue_landmarks[0]

      // Check if tongue keypoints exist
      if (!tongueLandmarks.keypoints || tongueLandmarks.keypoints.length < 6)
        return 0

      // Get tongue tip middle point
      let middle_tip = {
        x: tongueLandmarks.keypoints[1].x,
        y: tongueLandmarks.keypoints[1].y,
        z: 0,
        visibility: 0,
      }

      // Get lips
      let upper_lip = faceLandmarks[Index.upper_lip_top_middle]

      let mouth_left = faceLandmarks[Index.outer_lip_left_middle]
      let mouth_right = faceLandmarks[Index.outer_lip_right_middle]
      let mouth_midpoint = calcMidpoint(mouth_left, mouth_right)

      // Calculate vertical distance from tongue tip to lip midpoint
      // Positive value means tongue is below lip midpoint
      let offset = calcDistance(middle_tip, mouth_midpoint)

      // Calculate mouth height as reference
      let mouth_height = calcDistance(upper_lip, mouth_midpoint)

      // Normalize vertical offset by average of mouth height and eye distance
      let normalized_offset = offset / mouth_height

      // For down movement, we want a positive score when tongue moves down (positive offset)
      // So we directly use the normalized offset with a scaling factor
      return normalized_offset * 3
    },
  },
} satisfies Record<string, ActionFormula>

export function cropMouthRegion(faceLandmarks: NormalizedLandmark[]) {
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

  // return [
  //   [top_left, top_right],
  //   [bottom_left, bottom_right],
  //   [top_left, bottom_left],
  //   [top_right, bottom_right],
  // ]

  let min_x = Math.min(top_left.x, bottom_left.x)
  let max_x = Math.max(top_right.x, bottom_right.x)
  let min_y = Math.min(top_left.y, top_right.y) // modify: use top point's y as min_y
  let max_y = Math.max(bottom_left.y, bottom_right.y) // modify: use bottom point's y as max_y

  top_left = {
    x: min_x,
    y: min_y,
    z: top_left.z,
    visibility: top_left.visibility,
  }
  top_right = {
    x: max_x,
    y: min_y,
    z: top_right.z,
    visibility: top_right.visibility,
  }
  bottom_left = {
    x: min_x,
    y: max_y,
    z: bottom_left.z,
    visibility: bottom_left.visibility,
  }
  bottom_right = {
    x: max_x,
    y: max_y,
    z: bottom_right.z,
    visibility: bottom_right.visibility,
  }

  return {
    top_left,
    top_right,
    bottom_left,
    bottom_right,
    min_x,
    max_x,
    min_y,
    max_y,
  }
}

export function lookupActionFormula(args: {
  action_name: string
  version: string
}) {
  return Object.values(ActionFormula).find(
    formula =>
      formula.action_name == args.action_name &&
      formula.version == args.version,
  )
}

export function calcActionScore(args: {
  action_id: ActionId
  faceLandmarkResult: FaceLandmarkerResult
  tongueLandmarkResult: TongueLandmarkerResult
}): { score: number; version: string } {
  // add try catch to handle the error "TypeError: Cannot read properties of undefined (reading 'x')"
  try {
    let { action_id, faceLandmarkResult, tongueLandmarkResult } = args

    let faceLandmarks = faceLandmarkResult.faceLandmarks[0]

    let upperLip = calcMidpoint(
      faceLandmarkResult.faceLandmarks[0][11],
      faceLandmarkResult.faceLandmarks[0][12],
    )
    let lowerLip = calcMidpoint(
      faceLandmarkResult.faceLandmarks[0][15],
      faceLandmarkResult.faceLandmarks[0][16],
    )
    let leftCheekDistance = calcDistance(
      faceLandmarks[Index.outer_lip_left_middle],
      faceLandmarks[Index.left_cheek_outer],
    )
    let rightCheekDistance = calcDistance(
      faceLandmarks[Index.outer_lip_right_middle],
      faceLandmarks[Index.right_cheek_outer],
    )
    let eyesDistance = calcDistance(
      faceLandmarkResult.faceLandmarks[0][33],
      faceLandmarkResult.faceLandmarks[0][263],
    )
    let innerEyeDistance = calcDistance(
      faceLandmarks[Index.right_eye_inner],
      faceLandmarks[Index.left_eye_inner],
    )
    // the whole cheek part including left and right cheek
    let outerCheekDistance = calcDistance(
      faceLandmarks[Index.left_cheek_outer],
      faceLandmarks[Index.right_cheek_outer],
    )
    let mouthWidth = calcDistance(
      faceLandmarks[Index.outer_lip_right_middle],
      faceLandmarks[Index.outer_lip_left_middle],
    )
    let mouthHeight = calcDistance(
      faceLandmarks[Index.upper_lip_top_middle],
      faceLandmarks[Index.lower_lip_bottom_middle],
    )
    let insideMouthWidth = calcDistance(
      faceLandmarks[Index.inner_mouth_left],
      faceLandmarks[Index.inner_mouth_right],
    )
    let insideMouthHeight = calcDistance(
      faceLandmarks[Index.upper_lip_bottom_middle],
      faceLandmarks[Index.lower_lip_top_middle],
    )
    let mouthPiece = calcDistance(
      faceLandmarkResult.faceLandmarks[0][Index.philtrum_top],
      faceLandmarkResult.faceLandmarks[0][Index.jaw_middle],
    )

    // let lipDistance = calcDistance(
    //   faceLandmarkResult.faceLandmarks[0][0],
    //   faceLandmarkResult.faceLandmarks[0][17],
    // )

    let lipProtrusion = calcDistance(
      faceLandmarkResult.faceLandmarks[0][Index.upper_lip_top_middle],
      faceLandmarkResult.faceLandmarks[0][Index.nose_middle],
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

    let rightCheekPointsIndexList = [
      36, 205, 187, 192, 135, 169, 210, 202, 212, 186, 92, 165, 203,
    ]
    expand3DPolygonLines(rightCheekPointsIndexList)

    let rightCheekPoints = RegionIndex.right_cheek.map(
      index => faceLandmarkResult.faceLandmarks[0][index],
    )

    let rightCheekSpace = calc3DPolygonArea(rightCheekPoints)
    // for square version
    // let rightCheekVolume = calcCheekVolume(rightCheekPoints)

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

        let formula = ActionFormula.open_mouth_v3
        // let formula = ActionFormula.open_mouth_v4

        let score = formula.calcScore(faceLandmarkResult)
        let version = formula.version

        return { score, version }
      }
      case JawLeft: {
        // TODO detect the mouth left/right distortion
        // left and right distortion has same effect as the distortion degree in positive enlarge
        // use left cheek distance and right cheek distance

        // let score =
        //   rightCheekDistance > leftCheekDistance
        //     ? abs(rightCheekDistance - leftCheekDistance) / outerCheekDistance
        //     : 0
        // let version = 'v1'

        // score = abs(leftCheekDistance - rightCheekDistance) / outerCheekDistance
        // TODO detect mouth left/right
        // reference: https://medium.com/studio-neiro-ai/mediapipe-blendshape-coefficients-visualization-e01e6295c087

        // let jawLeft = getFaceBlendshape(faceLandmarkResult, 'jawLeft')!
        // let mouthLeft = getFaceBlendshape(faceLandmarkResult, 'mouthLeft')!
        // let score = jawLeft.score + mouthLeft.score
        // let version = 'v2'

        let formula = ActionFormula.jaw_left_v4
        // let formula = ActionFormula.jaw_left_v5

        let score = formula.calcScore(faceLandmarkResult)
        let version = formula.version

        return { score, version }
      }
      case JawRight: {
        // TODO detect the mouth left/right distortion
        // left and right distortion has same effect as the distortion degree in positive enlarge
        // use left cheek distance and right cheek distance
        // let score =
        //   leftCheekDistance > rightCheekDistance
        //     ? abs(leftCheekDistance - rightCheekDistance) / outerCheekDistance
        //     : 0
        // let version = 'v1'

        // score = abs(leftCheekDistance - rightCheekDistance) / outerCheekDistance
        // TODO detect mouth left/right
        // reference: https://medium.com/studio-neiro-ai/mediapipe-blendshape-coefficients-visualization-e01e6295c087

        // let jawRight = getFaceBlendshape(faceLandmarkResult, 'jawRight')!
        // let mouthRight = getFaceBlendshape(faceLandmarkResult, 'mouthRight')!
        // let score = jawRight.score + mouthRight.score
        // let version = 'v2'

        let formula = ActionFormula.jaw_right_v4
        // let formula = ActionFormula.jaw_right_v5

        let score = formula.calcScore(faceLandmarkResult)
        let version = formula.version

        return { score, version }
      }
      case Grin: {
        // TODO detect grin degree
        // use mouth width and cheek distance
        // let score = mouthWidth / outerCheekDistance
        // let version = 'v1'

        // grin v4
        // use the eye distance and the mouth width
        let formula = ActionFormula.lip_retraction_v4
        let score = formula.calcScore(faceLandmarkResult)
        let version = formula.version
        // let score = mouthWidth / innerEyeDistance
        // let version = 'v4'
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
        let formula = ActionFormula.lip_protrusion_v4
        let score = formula.calcScore(faceLandmarkResult)
        let version = formula.version
        // let score = lipProtrusion / innerEyeDistance
        // let version = 'v4'
        return { score, version }
      }
      case Frown: {
        // let frown = getFaceBlendshape(faceLandmarkResult, 'browInnerUp')!
        // let score = 1 - frown.score
        // let version = 'v1'

        // frown v4
        // use the eye distance and the elbrow distance
        let formula = ActionFormula.frown_v4
        let score = formula.calcScore(faceLandmarkResult)
        let version = formula.version
        // let score = innerEyeDistance / elbrowDistance
        // let version = 'v4'
        return { score, version }
      }

      case PuffCheek: {
        // let cheekPuff = getFaceBlendshape(faceLandmarkResult, 'cheekPuff')!
        // let score = cheekPuff.score
        // let version = 'v1'

        let formula = ActionFormula.puff_cheek_v2

        let score = formula.calcScore(faceLandmarkResult)
        let version = formula.version

        // puff cheek v4
        // use the eye distance and the cheek square
        // let score = (rightCheekSpace + leftCheekSpace) / innerEyeDistance
        // let version = 'v4'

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
        // tongueLandmarkResult.tongue_landmarks[3]
        // let score = 0.5
        // let version = 'dummy'

        let formula = ActionFormula.tongue_left_t1
        let score = formula.calcScore(faceLandmarkResult, tongueLandmarkResult)
        let version = formula.version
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
  } catch (error) {
    console.error('Error in calcActionScore:', error)
    return { score: 0, version: '1.0' }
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

function expand3DPolygonLines(index_list: number[]): LineSegment[] {
  // 使用海伦公式计算3D空间中的多边形面积
  let n = index_list.length
  let segments: LineSegment[] = []

  // 将多边形分解为三角形
  for (let i = 1; i < n - 1; i++) {
    // 海伦公式
    segments.push([index_list[0], index_list[i]])
    segments.push([index_list[i], index_list[i + 1]])
    segments.push([index_list[i + 1], index_list[0]])
  }

  return segments
}

//new method to calc cheek volume with tetrahedron volume
function calcCheekVolume(points: NormalizedLandmark[]) {
  // 计算脸颊中心点作为参考点
  const centerPoint = points.reduce(
    (acc, point) => ({
      x: acc.x + point.x,
      y: acc.y + point.y,
      z: acc.z + point.z,
      visibility: 1,
    }),
    { x: 0, y: 0, z: 0, visibility: 1 },
  )

  centerPoint.x /= points.length
  centerPoint.y /= points.length
  centerPoint.z /= points.length

  // 计算到中心点的总体积
  let totalVolume = 0
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i]
    const p2 = points[(i + 1) % points.length]

    // 计算四面体体积
    totalVolume += calcTetrahedronVolume(centerPoint, p1, p2, {
      x: centerPoint.x,
      y: centerPoint.y,
      z: centerPoint.z + 0.1, // 添加一个偏移点来构建四面体
      visibility: 1,
    })
  }

  return Math.abs(totalVolume)
}

function calcTetrahedronVolume(
  p1: NormalizedLandmark,
  p2: NormalizedLandmark,
  p3: NormalizedLandmark,
  p4: NormalizedLandmark,
) {
  // 计算四面体体积：V = |a·(b×c)| / 6
  // 其中 a、b、c 是从一个顶点到其他三个顶点的向量
  const a = {
    x: p2.x - p1.x,
    y: p2.y - p1.y,
    z: p2.z - p1.z,
  }

  const b = {
    x: p3.x - p1.x,
    y: p3.y - p1.y,
    z: p3.z - p1.z,
  }

  const c = {
    x: p4.x - p1.x,
    y: p4.y - p1.y,
    z: p4.z - p1.z,
  }

  // 计算叉积 b×c
  const crossProduct = {
    x: b.y * c.z - b.z * c.y,
    y: b.z * c.x - b.x * c.z,
    z: b.x * c.y - b.y * c.x,
  }

  // 计算点积 a·(b×c)
  const volume =
    (a.x * crossProduct.x + a.y * crossProduct.y + a.z * crossProduct.z) / 6

  return Math.abs(volume)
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

export function drawActionFormula(
  formula: ActionFormula,
  faceLandmarkerResult: FaceLandmarkerResult,
  tongueLandmarkerResult: TongueLandmarkerResult,
  drawingUtils: DrawingUtils,
  options?: {
    /* 0 to 1 */
    opacity?: number
  },
) {
  let opacity = options?.opacity ?? 1

  for (let landmarks of faceLandmarkerResult.faceLandmarks) {
    for (let line of formula.lines) {
      let color = line.color ?? '#00FFFF'
      let alpha = Math.floor(opacity * (line.opacity ?? 1) * 255)
        .toString(16)
        .padStart(2, '0')

      if ('segments' in line) {
        let connections = line.segments.map(([start, end]) => ({
          start,
          end,
        }))
        drawingUtils.drawConnectors(landmarks, connections, {
          color: color + alpha,
          lineWidth: 8 * (line.width ?? 1),
        })
      }

      if ('calc_lines' in line) {
        let lines = line.calc_lines(
          faceLandmarkerResult,
          tongueLandmarkerResult,
        )
        let points: NormalizedLandmark[] = []
        let connections: { start: number; end: number }[] = []
        let index = 0
        for (let [start, end] of lines) {
          points.push(start)
          points.push(end)
          connections.push({ start: index, end: index + 1 })
          index += 2
        }
        drawingUtils.drawConnectors(points, connections, {
          color: color + alpha,
          lineWidth: 8 * (line.width ?? 1),
        })
      }
    }
  }
}
