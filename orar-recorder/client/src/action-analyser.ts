import {
  DrawingUtils,
  FaceLandmarkerResult,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import { TongueLandmarkerResult } from './tongue-landmarker.js'
import {
  getFaceBlendshapeScore,
  FaceLandmarkerIndex as Index,
} from './face-landmarker.js'
import { JawLandmarkerResult } from './jaw-landmarker.js'
import { CropRegion } from './detect-face-region.js'
import { BoundingBox } from './box-model.js'

let { abs } = Math

const RegionIndex = {
  right_cheek: [36, 205, 187, 192, 135, 169, 210, 202, 212, 186, 92, 165, 203],
  left_cheek: [423, 426, 322, 410, 287, 422, 430, 434, 416, 411, 425, 266],
}
export const FaceLandmarkerRegionIndex = RegionIndex

export type ActionName =
  | 'Face at rest'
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
  | 'DDK (pa)'
  | 'DDK (ta)'
  | 'DDK (ka)'
  | 'DDK (pataka)'

export function actionClassify(actionName: ActionName) {
  switch (actionName) {
    case 'Open jaw wide':
    case 'Jaw left':
    case 'Jaw right':
      return 'jaw' as const
    case 'Tongue Up':
    case 'Tongue Down':
    case 'Tongue Left':
    case 'Tongue Right':
      return 'tongue' as const
    default:
      return 'face' as const
  }
}

export type ActionFormula<T = unknown> = {
  version: string
  action_name: ActionName
  description: string
  lines: Line[]
  calcScore(context: ActionContext): number | null
  reverseScore?(context: ActionContext, target_score: number): T
  active?: boolean
  is_jaw?: boolean
  is_tongue?: boolean
  in_review?: boolean
}

export type ActionContext = {
  /** face landmarks in normalized image coordinates from mediapipe */
  faceLandmarks: FaceLandmarkerResult['faceLandmarks'][number]
  /** face blendshapes results from mediapipe */
  faceBlendshapes: FaceLandmarkerResult['faceBlendshapes'][number]
  /** optional tongue landmarks from tongue-box-model */
  tongueLandmark: TongueLandmarkerResult
  /** optional jaw landmarks from jaw-box-model */
  jawLandmark: JawLandmarkerResult
  // TODO add audio context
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
        context: ActionContext,
      ): [start: NormalizedLandmark, end: NormalizedLandmark][]
    }
)

export type LineSegment = [start: number, end: number]

const innerEyeCornerLine: Line = {
  name: 'inner eye corner distance',
  segments: [[Index.left_eye_inner, Index.right_eye_inner]],
  width: 0.5,

  /* face style */
  // color: '#00FFFF',

  /* tongue style */
  // opacity: 1,
  // width: 0.5,
  // color: '#00FF00',
}

const tongueTipLine: Omit<Line, 'calc_lines'> = {
  name: 'tongue tip line',
  opacity: 1,
  width: 0.5,
  color: '#00FFFF',
}

const lipMiddleVerticalLine: Line = {
  name: 'lip middle vertical line',
  opacity: 1,
  width: 0.25,
  color: '#FFFF00',
  segments: [[Index.upper_lip_top_middle, Index.lower_lip_bottom_middle]],
}

const tongueHorizontalLine: Line = {
  ...tongueTipLine,
  name: 'tongue horizontal line',
  calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
    if (!tongue_tip) return []
    let result = calcPerpendicularPoint(
      [
        faceLandmarks[Index.upper_lip_top_middle],
        faceLandmarks[Index.lower_lip_bottom_middle],
      ],
      tongue_tip.center,
    )
    return [[result.intersectionPoint, tongue_tip.center]]
  },
}

const lipMiddleHorizontalLine: Line = {
  name: 'lip middle horizontal line',
  opacity: 1,
  width: 0.25,
  color: '#FFFF00',
  segments: [[Index.outer_lip_left_middle, Index.outer_lip_right_middle]],
}

const tongueVerticalLine: Line = {
  ...tongueTipLine,
  name: 'tongue vertical line',
  calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
    if (!tongue_tip) return []
    let result = calcPerpendicularPoint(
      [
        faceLandmarks[Index.outer_lip_left_middle],
        faceLandmarks[Index.outer_lip_right_middle],
      ],
      tongue_tip.center,
    )
    return [[result.intersectionPoint, tongue_tip.center]]
  },
}

export type TongueFormulaReverseScoreResult = {
  middleLine: LineParameter
  movementLine: LineParameter
  intersectionPoint: NormalizedLandmark
  tip: NormalizedLandmark
  reversed_score: number
}

export const ActionFormula = {
  // use inside mouth height and mouthpiece(philtrum+mouth+jaw) length
  // let baseLength = (jawLength + philtrumLength) / 2
  open_mouth_v1: {
    in_review: false,
    version: 'v1',
    action_name: 'Open jaw wide',
    description:
      'using the ratio of a inside mouth height and length of philtrum and length jaw',
    lines: [
      {
        name: 'mouth height',
        segments: [[Index.upper_lip_top_middle, Index.lower_lip_bottom_middle]],
      },
      {
        name: 'philtrum length',
        segments: [[Index.philtrum_top, Index.upper_lip_top_middle]],
      },
      {
        name: 'jaw length',
        segments: [[Index.jaw_top, Index.jaw_bottom]],
      },
    ],
    calcScore({ faceLandmarks }) {
      let mouthHeight = calcDistance(
        faceLandmarks[Index.upper_lip_top_middle],
        faceLandmarks[Index.lower_lip_bottom_middle],
      )
      let philtrumLength = calcDistance(
        faceLandmarks[Index.philtrum_top],
        faceLandmarks[Index.upper_lip_top_middle],
      )
      let jawLength = calcDistance(
        faceLandmarks[Index.jaw_top],
        faceLandmarks[Index.jaw_bottom],
      )
      return mouthHeight / (philtrumLength + jawLength)
    },
  },

  // v2 used faceBlendShape
  // reference: https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation/2928266-mouthclose
  open_mouth_v2: {
    in_review: false,
    version: 'v2',
    action_name: 'Open jaw wide',
    description: 'using faceBlendShape',
    lines: [],
    calcScore({ faceBlendshapes }) {
      let jawOpen = getFaceBlendshapeScore(faceBlendshapes, 'jawOpen')
      let mouthClose = getFaceBlendshapeScore(faceBlendshapes, 'mouthClose')
      let mouthOpen = jawOpen - mouthClose
      return mouthOpen
    },
  },

  open_mouth_v3: {
    in_review: false,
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
        segments: [[Index.philtrum_top, Index.jaw_bottom]],
        color: '#FF0000',
        width: 1,
      },
    ],
    calcScore({ faceLandmarks }) {
      let insideMouthHeight = calcDistance(
        faceLandmarks[Index.upper_lip_bottom_middle],
        faceLandmarks[Index.lower_lip_top_middle],
      )
      let philtrumTop_to_jawBottom = calcDistance(
        faceLandmarks[Index.philtrum_top],
        faceLandmarks[Index.jaw_bottom],
      )

      return insideMouthHeight / philtrumTop_to_jawBottom
    },
  },

  open_mouth_v4: {
    in_review: false,
    version: 'v4',
    action_name: 'Open jaw wide',
    description:
      'using the ratio of a mouth height and distance between inner eye corners',
    lines: [
      {
        name: 'mouth height',
        segments: [[Index.upper_lip_top_middle, Index.lower_lip_bottom_middle]],
      },
      innerEyeCornerLine,
    ],
    calcScore({ faceLandmarks }) {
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

  // using custom jaw detection model
  open_mouth_v5: {
    in_review: true,
    version: 'v5',
    action_name: 'Open jaw wide',
    description:
      'using the ratio of distance between philtrum top and jaw bottom / distance between inner eye corners',
    active: true,
    lines: [
      {
        name: 'Philtrum Top to Jaw Bottom Distance',
        calc_lines({ faceLandmarks, jawLandmark: { jaw_bottom } }) {
          if (!jaw_bottom) return []
          return [[faceLandmarks[Index.philtrum_top], jaw_bottom.center]]
        },
        color: '#FF0000',
        width: 1,
      },
      innerEyeCornerLine,
    ],
    is_jaw: true,
    calcScore({ faceLandmarks, jawLandmark: { jaw_bottom } }) {
      if (!jaw_bottom) return null
      let philtrumTop_to_jawBottom = calcDistance(
        faceLandmarks[Index.philtrum_top],
        jaw_bottom.center,
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )

      return philtrumTop_to_jawBottom / innerEyeDistance
    },
  },

  // let score =
  //   rightCheekDistance > leftCheekDistance
  //     ? abs(rightCheekDistance - leftCheekDistance) / outerCheekDistance
  //     : 0
  jaw_left_v1: {
    in_review: false,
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
    ],
    calcScore({ faceLandmarks }) {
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
    in_review: false,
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
    ],
    calcScore({ faceLandmarks }) {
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
  jaw_left_v2: {
    in_review: false,
    version: 'v2',
    action_name: 'Jaw left',
    description: 'using faceBlendShape',
    lines: [],
    calcScore({ faceBlendshapes }) {
      let jawLeft = getFaceBlendshapeScore(faceBlendshapes, 'jawLeft')
      let mouthLeft = getFaceBlendshapeScore(faceBlendshapes, 'mouthLeft')
      return jawLeft + mouthLeft
    },
  },
  jaw_right_v2: {
    in_review: false,
    version: 'v2',
    action_name: 'Jaw right',
    description: 'using faceBlendShape',
    lines: [],
    calcScore({ faceBlendshapes }) {
      let jawRight = getFaceBlendshapeScore(faceBlendshapes, 'jawRight')
      let mouthRight = getFaceBlendshapeScore(faceBlendshapes, 'mouthRight')
      return jawRight + mouthRight
    },
  },
  jaw_left_v4: {
    in_review: false,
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
      innerEyeCornerLine,
    ],
    calcScore({ faceLandmarks }) {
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
    in_review: false,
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
      innerEyeCornerLine,
    ],
    calcScore({ faceLandmarks }) {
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
    in_review: false,
    version: 'v5',
    action_name: 'Jaw left',
    description:
      'using the ratio of a upside-down isosceles triangle (等腰三角形) of inner eye corners and jaw middle point',
    lines: [
      {
        name: 'left eye inner to jaw middle distance',
        segments: [[Index.left_eye_inner, Index.jaw_bottom]],
        color: '#00FFFF',
      },
      {
        name: 'right eye inner to jaw middle distance',
        segments: [[Index.right_eye_inner, Index.jaw_bottom]],
        color: '#00FFFF',
      },
    ],
    calcScore({ faceLandmarks }) {
      let leftLength = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.jaw_bottom],
      )
      let rightLength = calcDistance(
        faceLandmarks[Index.right_eye_inner],
        faceLandmarks[Index.jaw_bottom],
      )
      return rightLength / leftLength
    },
  },
  jaw_right_v5: {
    in_review: false,
    version: 'v5',
    action_name: 'Jaw right',
    description:
      'using the ratio of a upside-down isosceles triangle (等腰三角形) of inner eye corners and jaw middle point',
    lines: [
      {
        name: 'left eye inner to jaw middle distance',
        segments: [[Index.left_eye_inner, Index.jaw_bottom]],
        color: '#00FFFF',
      },
      {
        name: 'right eye inner to jaw middle distance',
        segments: [[Index.right_eye_inner, Index.jaw_bottom]],
        color: '#00FFFF',
      },
    ],
    calcScore({ faceLandmarks }) {
      let leftLength = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.jaw_bottom],
      )
      let rightLength = calcDistance(
        faceLandmarks[Index.right_eye_inner],
        faceLandmarks[Index.jaw_bottom],
      )
      return leftLength / rightLength
    },
  },

  // let score = mouthWidth / outerCheekDistance
  // let version = 'v1'
  lip_retraction_v1: {
    in_review: false,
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
    calcScore({ faceLandmarks }) {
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
    in_review: true,
    version: 'v4',
    action_name: 'Lip retraction',
    description: 'use the eye distance and the mouth width',
    active: true,
    lines: [
      innerEyeCornerLine,
      {
        name: 'mouth width',
        segments: [[Index.outer_lip_left_middle, Index.outer_lip_right_middle]],
        color: '#FF0000',
      },
    ],
    calcScore({ faceLandmarks }) {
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
    in_review: false,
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
    calcScore({ faceLandmarks }) {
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

  lip_protrusion_v2: {
    in_review: false,
    version: 'v2',
    action_name: 'Lip protrusion',
    description: 'using faceBlendShape',
    lines: [],
    calcScore({ faceBlendshapes }) {
      let mouthPucker = getFaceBlendshapeScore(faceBlendshapes, 'mouthPucker')
      return mouthPucker
    },
  },

  // pout v4
  // use the eye distance and lipProtrusion
  lip_protrusion_v4: {
    in_review: false,
    version: 'v4',
    action_name: 'Lip protrusion',
    description:
      'use the inner eye distance and the distance between upper lip to nose middle',
    lines: [
      innerEyeCornerLine,
      {
        name: 'upper lip to nose distance',
        segments: [[Index.upper_lip_top_middle, Index.nose_middle]],
        color: '#00FFFF',
      },
    ],
    calcScore({ faceLandmarks }) {
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let lipProtrusion = calcDistance(
        faceLandmarks[Index.upper_lip_top_middle],
        faceLandmarks[Index.nose_middle],
      )
      return lipProtrusion / innerEyeDistance
    },
  },

  frown_v1: {
    in_review: false,
    version: 'v1',
    action_name: 'Frowning',
    description: 'using faceBlendShape',
    lines: [],
    calcScore({ faceBlendshapes }) {
      let frown = getFaceBlendshapeScore(faceBlendshapes, 'browInnerUp')
      return 1 - frown
    },
  },

  // use the eye distance and the elbrow distance
  frown_v4: {
    in_review: false,
    version: 'v4',
    action_name: 'Frowning',
    description: 'use the eye distance and the eyebrow distance',
    lines: [
      innerEyeCornerLine,
      {
        name: 'eyebrow distance',
        segments: [[Index.right_eyebrow_inner, Index.left_eyebrow_inner]],
        color: '#00FFFF',
      },
    ],
    calcScore({ faceLandmarks }) {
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

  puff_cheek_v1: {
    in_review: false,
    version: 'v1',
    action_name: 'Puff Cheek',
    description: 'using faceBlendShape',
    lines: [],
    calcScore({ faceBlendshapes }) {
      let cheekPuff = getFaceBlendshapeScore(faceBlendshapes, 'cheekPuff')
      return cheekPuff
    },
  },

  puff_cheek_v2: {
    in_review: false,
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
    calcScore({ faceLandmarks }) {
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
    in_review: false,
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
      innerEyeCornerLine,
    ],
    calcScore({ faceLandmarks }) {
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

      // area version
      let rightCheekSpace = calc3DPolygonArea(rightCheekPoints)
      let leftCheekSpace = calc3DPolygonArea(leftCheekPoints)

      // for square version
      // let rightCheekVolume = calcCheekVolume(rightCheekPoints)
      // let leftCheekVolume = calcCheekVolume(leftCheekPoints)

      return (rightCheekSpace + leftCheekSpace) / innerEyeDistance
    },
  },

  tongue_left_t1: {
    in_review: false,
    version: 't1',
    action_name: 'Tongue Left',
    description:
      'Calculate the ratio of the distance from tongue tip to right inner eye corner divided by the distance between both inner eye corners to evaluate tongue leftward movement',
    lines: [
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let right_eye_inner = faceLandmarks[Index.right_eye_inner]
          // connect tongue tip to far side inner eye corner
          return [[tongue_tip.center, right_eye_inner]]
        },
      },
      innerEyeCornerLine,
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null
      let tongueFarEyeDistance = calcDistance(
        tongue_tip.center,
        faceLandmarks[Index.right_eye_inner],
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      return tongueFarEyeDistance / innerEyeDistance
    },
  },

  tongue_right_t1: {
    in_review: false,
    version: 't1',
    action_name: 'Tongue Right',
    description:
      'Calculate the ratio of the distance from tongue tip to left inner eye corner divided by the distance between both inner eye corners to evaluate tongue rightward movement',
    lines: [
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let left_eye_inner = faceLandmarks[Index.left_eye_inner]
          // connect tongue tip to far side inner eye corner
          return [[tongue_tip.center, left_eye_inner]]
        },
      },
      innerEyeCornerLine,
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null
      let tongueFarEyeDistance = calcDistance(
        tongue_tip.center,
        faceLandmarks[Index.left_eye_inner],
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      return tongueFarEyeDistance / innerEyeDistance
    },
  },

  tongue_up_t2: {
    in_review: false,
    version: 't2',
    action_name: 'Tongue Up',
    description:
      'Calculate the ratio of the distance from tongue tip to the midpoint between both inner eye corners divided by the distance between both inner eye corners to evaluate tongue upward movement',
    lines: [
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let eye_midpoint = calcMidpoint(
            faceLandmarks[Index.left_eye_inner],
            faceLandmarks[Index.right_eye_inner],
          )
          return [[tongue_tip.center, eye_midpoint]]
        },
      },
      innerEyeCornerLine,
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null
      let eye_midpoint = calcMidpoint(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let mouthMidpoint = calcMidpoint(
        faceLandmarks[Index.outer_lip_left_middle],
        faceLandmarks[Index.outer_lip_right_middle],
      )
      if (mouthMidpoint.y > tongue_tip.center.y) {
        let tipToMouthMidpointDistance = -calcDistance(
          tongue_tip.center,
          mouthMidpoint,
        )
        return tipToMouthMidpointDistance / innerEyeDistance
      } else {
        let tipToEyesMidpointDistance = calcDistance(
          tongue_tip.center,
          eye_midpoint,
        )
        return tipToEyesMidpointDistance / innerEyeDistance
      }
    },
  },

  tongue_down_t2: {
    in_review: false,
    version: 't2',
    action_name: 'Tongue Down',
    description:
      'Calculate the ratio of the distance from tongue tip to the midpoint between both inner eye corners divided by the distance between both inner eye corners to evaluate tongue downward movement',
    lines: [
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let eye_midpoint = calcMidpoint(
            faceLandmarks[Index.left_eye_inner],
            faceLandmarks[Index.right_eye_inner],
          )
          return [[tongue_tip.center, eye_midpoint]]
        },
      },
      innerEyeCornerLine,
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null
      let eye_midpoint = calcMidpoint(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let tipToEyesMidpointDistance = calcDistance(
        tongue_tip.center,
        eye_midpoint,
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      let mouthMidpoint = calcMidpoint(
        faceLandmarks[Index.outer_lip_left_middle],
        faceLandmarks[Index.outer_lip_right_middle],
      )
      if (tongue_tip.center.y > mouthMidpoint.y) {
        let tipToMouthMidpointDistance = -calcDistance(
          tongue_tip.center,
          mouthMidpoint,
        )
        return tipToMouthMidpointDistance / innerEyeDistance
      } else {
        return tipToEyesMidpointDistance / innerEyeDistance
      }
    },
  },

  tongue_left_t2: {
    in_review: false,
    version: 't2',
    action_name: 'Tongue Left',
    description:
      'Calculate the ratio of the distance from tongue tip to the midpoint between both inner eye corners divided by the distance between both inner eye corners to evaluate tongue leftward movement',
    lines: [
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let eye_midpoint = calcMidpoint(
            faceLandmarks[Index.left_eye_inner],
            faceLandmarks[Index.right_eye_inner],
          )
          return [[tongue_tip.center, eye_midpoint]]
        },
      },
      innerEyeCornerLine,
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null

      // Get inner eye corners
      let rightInnerEye = faceLandmarks[Index.right_eye_inner]
      let leftInnerEye = faceLandmarks[Index.left_eye_inner]

      // Calculate midpoint between inner eye corners
      let eyesMidpoint = calcMidpoint(rightInnerEye, leftInnerEye)

      // Calculate distance from tongue tip to eyes midpoint
      let tipToEyesMidpointDistance = calcDistance(
        tongue_tip.center,
        eyesMidpoint,
      )

      // Calculate distance between both inner eye corners
      let innerEyeDistance = calcDistance(rightInnerEye, leftInnerEye)

      if (tongue_tip.center.x < eyesMidpoint.x) {
        return tipToEyesMidpointDistance / innerEyeDistance
      } else {
        return -tipToEyesMidpointDistance / innerEyeDistance
      }
    },
  },

  tongue_right_t2: {
    in_review: false,
    version: 't2',
    action_name: 'Tongue Right',
    description:
      'Calculate the ratio of the distance from tongue tip to the midpoint between both inner eye corners divided by the distance between both inner eye corners to evaluate tongue rightward movement',
    lines: [
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let eye_midpoint = calcMidpoint(
            faceLandmarks[Index.left_eye_inner],
            faceLandmarks[Index.right_eye_inner],
          )
          return [[tongue_tip.center, eye_midpoint]]
        },
      },
      innerEyeCornerLine,
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null

      // Get inner eye corners
      let rightInnerEye = faceLandmarks[Index.right_eye_inner]
      let leftInnerEye = faceLandmarks[Index.left_eye_inner]

      // Calculate midpoint between inner eye corners
      let eyesMidpoint = calcMidpoint(rightInnerEye, leftInnerEye)

      // Calculate distance from tongue tip to eyes midpoint
      let tipToEyesMidpointDistance = calcDistance(
        tongue_tip.center,
        eyesMidpoint,
      )

      // Calculate distance between both inner eye corners
      let innerEyeDistance = calcDistance(rightInnerEye, leftInnerEye)
      if (tongue_tip.center.x > eyesMidpoint.x) {
        return tipToEyesMidpointDistance / innerEyeDistance
      } else {
        return -tipToEyesMidpointDistance / innerEyeDistance
      }
    },
  },

  tongue_left_t3: {
    in_review: false,
    version: 't3',
    action_name: 'Tongue Left',
    description:
      'Calculate tongue leftward movement using a combination of tongue tip position relative to mouth corners and inner eye corners',
    lines: [
      lipMiddleVerticalLine,
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let mouth_midpoint = calcMidpoint(
            faceLandmarks[Index.upper_lip_top_middle],
            faceLandmarks[Index.lower_lip_bottom_middle],
          )
          return [[tongue_tip.center, mouth_midpoint]]
        },
      },
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null

      // Get mouth corners
      let mouthLeft = faceLandmarks[Index.outer_lip_left_middle]
      let mouthRight = faceLandmarks[Index.outer_lip_right_middle]

      // Calculate midpoint between mouth corners
      let mouthMidpoint = calcMidpoint(mouthLeft, mouthRight)

      // Calculate horizontal distance from tongue tip to mouth midpoint
      let offset = calcDistance(tongue_tip.center, mouthMidpoint)

      // Calculate mouth width as reference
      let mouthMidpointToEdgeDistance = calcDistance(mouthMidpoint, mouthRight)
      if (tongue_tip.center.x < mouthMidpoint.x) {
        return offset / mouthMidpointToEdgeDistance
      } else {
        return -offset / mouthMidpointToEdgeDistance
      }

      // For left movement, we want a positive score when tongue moves left (negative offset)
      // So we negate the normalized offset and apply a scaling factor
    },
  },

  tongue_right_t3: {
    in_review: false,
    version: 't3',
    action_name: 'Tongue Right',
    description:
      'Calculate tongue rightward movement using a combination of tongue tip position relative to mouth corners and inner eye corners',
    lines: [
      lipMiddleVerticalLine,
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let mouth_midpoint = calcMidpoint(
            faceLandmarks[Index.upper_lip_top_middle],
            faceLandmarks[Index.lower_lip_bottom_middle],
          )
          return [[tongue_tip.center, mouth_midpoint]]
        },
      },
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null

      // Get mouth corners
      let mouthLeft = faceLandmarks[Index.outer_lip_left_middle]
      let mouthRight = faceLandmarks[Index.outer_lip_right_middle]

      // Calculate midpoint between mouth corners
      let mouthMidpoint = calcMidpoint(mouthLeft, mouthRight)

      // Calculate horizontal distance from tongue tip to mouth midpoint
      let offset = calcDistance(tongue_tip.center, mouthMidpoint)

      // Calculate mouth width as reference
      let mouthMidpointToEdgeDistance = calcDistance(mouthMidpoint, mouthLeft)

      // Normalize horizontal offset by average of mouth width and eye distance
      // Positive value means tongue is to the right of mouth midpoint
      if (tongue_tip.center.x > mouthMidpoint.x) {
        return offset / mouthMidpointToEdgeDistance
      } else {
        return -offset / mouthMidpointToEdgeDistance
      }
    },
  },

  tongue_up_t3: {
    in_review: false,
    version: 't3',
    action_name: 'Tongue Up',
    description:
      'Calculate tongue upward movement using a combination of tongue tip position relative to mouth corners and inner eye corners',
    lines: [
      lipMiddleHorizontalLine,
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let mouth_midpoint = calcMidpoint(
            faceLandmarks[Index.outer_lip_left_middle],
            faceLandmarks[Index.outer_lip_right_middle],
          )
          return [[tongue_tip.center, mouth_midpoint]]
        },
      },
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null

      // Get lips
      let lowerLip = faceLandmarks[Index.lower_lip_bottom_middle]
      let upperLip = faceLandmarks[Index.upper_lip_top_middle]
      let mouthMidpoint = calcMidpoint(lowerLip, upperLip)

      // Calculate vertical distance from tongue tip to lip midpoint
      // Negative value means tongue is above lip midpoint
      let offset = calcDistance(tongue_tip.center, mouthMidpoint)

      // Calculate mouth height as reference
      let mouthHeight = calcDistance(lowerLip, mouthMidpoint)

      if (tongue_tip.center.y < mouthMidpoint.y) {
        return -offset / mouthHeight
      } else {
        return offset / mouthHeight
      }
    },
  },

  tongue_down_t3: {
    in_review: false,
    version: 't3',
    action_name: 'Tongue Down',
    description:
      'Calculate tongue downward movement using a combination of tongue tip position relative to mouth corners and inner eye corners',
    lines: [
      lipMiddleHorizontalLine,
      lipMiddleVerticalLine,
      {
        ...tongueTipLine,
        calc_lines({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
          if (!tongue_tip) return []
          let mouthMidpoint = calcMidpoint(
            faceLandmarks[Index.outer_lip_left_middle],
            faceLandmarks[Index.outer_lip_right_middle],
          )
          return [[tongue_tip.center, mouthMidpoint]]
        },
      },
    ],
    is_tongue: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null

      // Get lips
      let upperLip = faceLandmarks[Index.upper_lip_top_middle]
      let lowerLip = faceLandmarks[Index.lower_lip_bottom_middle]
      let mouthMidpoint = calcMidpoint(lowerLip, upperLip)

      // Calculate vertical distance from tongue tip to lip midpoint
      // Positive value means tongue is below lip midpoint
      let offset = calcDistance(tongue_tip.center, mouthMidpoint)

      // Calculate mouth height as reference
      let mouthHeight = calcDistance(upperLip, mouthMidpoint)

      if (tongue_tip.center.y > mouthMidpoint.y) {
        return -offset / mouthHeight
      } else {
        return offset / mouthHeight
      }
    },
  },

  tongue_left_t4: {
    in_review: true,
    version: 't4',
    action_name: 'Tongue Left',
    description:
      'calculate the perpendicular distance from the tongue tip to the vertical line of the mouth top/bottom line',
    lines: [innerEyeCornerLine, lipMiddleVerticalLine, tongueHorizontalLine],
    is_tongue: true,
    active: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null
      let result = calcPerpendicularPoint(
        [
          faceLandmarks[Index.upper_lip_top_middle],
          faceLandmarks[Index.lower_lip_bottom_middle],
        ],
        tongue_tip.center,
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      if (tongue_tip.center.x > result.intersectionPoint.x) {
        return result.distance / innerEyeDistance
      } else {
        return -result.distance / innerEyeDistance
      }
    },
    reverseScore: genReverseTongueXScore(
      (tip_x: number, intersect_x: number) => (tip_x > intersect_x ? 1 : -1),
    ),
  },

  tongue_right_t4: {
    in_review: true,
    version: 't4',
    action_name: 'Tongue Right',
    description:
      'calculate the perpendicular distance from the tongue tip to the vertical line of the mouth top/bottom line',
    lines: [innerEyeCornerLine, lipMiddleVerticalLine, tongueHorizontalLine],
    is_tongue: true,
    active: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null
      let result = calcPerpendicularPoint(
        [
          faceLandmarks[Index.upper_lip_top_middle],
          faceLandmarks[Index.lower_lip_bottom_middle],
        ],
        tongue_tip.center,
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      if (tongue_tip.center.x < result.intersectionPoint.x) {
        return result.distance / innerEyeDistance
      } else {
        return -result.distance / innerEyeDistance
      }
    },
    reverseScore: genReverseTongueXScore(
      (tip_x: number, intersect_x: number) => (tip_x < intersect_x ? 1 : -1),
    ),
  },

  tongue_up_t4: {
    in_review: true,
    version: 't4',
    action_name: 'Tongue Up',
    description:
      'calculate the perpendicular distance from the tongue tip to the vertical line of the mouth top/bottom line',
    lines: [innerEyeCornerLine, lipMiddleHorizontalLine, tongueVerticalLine],
    is_tongue: true,
    active: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null
      let result = calcPerpendicularPoint(
        [
          faceLandmarks[Index.outer_lip_left_middle],
          faceLandmarks[Index.outer_lip_right_middle],
        ],
        tongue_tip.center,
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      if (tongue_tip.center.y < result.intersectionPoint.y) {
        return result.distance / innerEyeDistance
      } else {
        return -result.distance / innerEyeDistance
      }
    },
    reverseScore: genReverseTongueYScore(
      (tip_y: number, intersect_y: number) => (tip_y < intersect_y ? 1 : -1),
    ),
  },

  tongue_down_t4: {
    in_review: true,
    version: 't4',
    action_name: 'Tongue Down',
    description:
      'calculate the perpendicular distance from the tongue tip to the vertical line of the mouth top/bottom line',
    lines: [innerEyeCornerLine, lipMiddleHorizontalLine, tongueVerticalLine],
    is_tongue: true,
    active: true,
    calcScore({ faceLandmarks, tongueLandmark: { tongue_tip } }) {
      if (!tongue_tip) return null
      let result = calcPerpendicularPoint(
        [
          faceLandmarks[Index.outer_lip_left_middle],
          faceLandmarks[Index.outer_lip_right_middle],
        ],
        tongue_tip.center,
      )
      let innerEyeDistance = calcDistance(
        faceLandmarks[Index.left_eye_inner],
        faceLandmarks[Index.right_eye_inner],
      )
      if (tongue_tip.center.y > result.intersectionPoint.y) {
        return result.distance / innerEyeDistance
      } else {
        return -result.distance / innerEyeDistance
      }
    },
    reverseScore: genReverseTongueYScore(
      (tip_y: number, intersect_y: number) => (tip_y > intersect_y ? 1 : -1),
    ),
  },
} satisfies Record<string, ActionFormula>

function genReverseTongueYScore(
  calcSignedScore: (tip_y: number, intersect_y: number) => 1 | -1,
) {
  function reverseScore(
    { faceLandmarks, tongueLandmark: { tongue_tip } }: ActionContext,
    target_score: number,
  ): TongueFormulaReverseScoreResult | null {
    if (!tongue_tip) return null

    let innerEyeDistance = calcDistance(
      faceLandmarks[Index.left_eye_inner],
      faceLandmarks[Index.right_eye_inner],
    )

    let left = faceLandmarks[Index.outer_lip_left_middle]
    let right = faceLandmarks[Index.outer_lip_right_middle]
    let middleLine = calcLineParameter([left, right])
    let intersectionPoint = calcMidpoint(left, right)
    // TODO check if the middle line is horizontal or vertical
    let movementLine = calcPerpendicularLine(middleLine, intersectionPoint)

    function calcScore(y: number) {
      let x = calcX({ line: movementLine, y })
      let tip = {
        x,
        y,
        z: intersectionPoint.z,
        visibility: intersectionPoint.visibility,
      }
      let result = calcPerpendicularPoint([left, right], tip)
      let sign = calcSignedScore(tip.y, intersectionPoint.y)
      let reversed_score = (sign * result.distance) / innerEyeDistance
      return { reversed_score, tip }
    }

    let y = intersectionPoint.y
    let result = calcScore(y)
    let diff = Math.abs(result.reversed_score - target_score)

    let new_y = y + 1
    let new_result = calcScore(new_y)
    let new_diff = Math.abs(new_result.reversed_score - target_score)

    let sign = new_diff < diff ? 1 : -1

    // TODO use binary search
    for (;;) {
      new_y = y + sign
      new_result = calcScore(new_y)
      new_diff = Math.abs(new_result.reversed_score - target_score)
      if (new_diff < diff) {
        y = new_y
        result = new_result
        diff = new_diff
        continue
      }
      break
    }

    return {
      middleLine,
      movementLine,
      intersectionPoint,
      tip: result.tip,
      reversed_score: result.reversed_score,
    }
  }
  return reverseScore
}

function genReverseTongueXScore(
  calcSignedScore: (tip_x: number, intersect_x: number) => 1 | -1,
) {
  function reverseScore(
    { faceLandmarks, tongueLandmark: { tongue_tip } }: ActionContext,
    target_score: number,
  ): TongueFormulaReverseScoreResult | null {
    if (!tongue_tip) return null

    let innerEyeDistance = calcDistance(
      faceLandmarks[Index.left_eye_inner],
      faceLandmarks[Index.right_eye_inner],
    )

    let top = faceLandmarks[Index.upper_lip_top_middle]
    let bottom = faceLandmarks[Index.lower_lip_bottom_middle]
    let middleLine = calcLineParameter([top, bottom])
    let intersectionPoint = calcMidpoint(top, bottom)
    // TODO check if the middle line is horizontal or vertical
    let movementLine = calcPerpendicularLine(middleLine, intersectionPoint)

    function calcScore(x: number) {
      let y = calcY({ line: movementLine, x })
      let tip = {
        x,
        y,
        z: intersectionPoint.z,
        visibility: intersectionPoint.visibility,
      }
      let result = calcPerpendicularPoint([top, bottom], tip)
      let sign = calcSignedScore(tip.x, intersectionPoint.x)
      let reversed_score = (sign * result.distance) / innerEyeDistance
      return { reversed_score, tip }
    }

    let x = intersectionPoint.x
    let result = calcScore(x)
    let diff = Math.abs(result.reversed_score - target_score)

    let new_x = x + 1
    let new_result = calcScore(new_x)
    let new_diff = Math.abs(new_result.reversed_score - target_score)

    let sign = new_diff < diff ? 1 : -1

    // TODO use binary search
    for (;;) {
      new_x = x + sign
      new_result = calcScore(new_x)
      new_diff = Math.abs(new_result.reversed_score - target_score)
      if (new_diff < diff) {
        x = new_x
        result = new_result
        diff = new_diff
        continue
      }
      break
    }

    return {
      middleLine,
      movementLine,
      intersectionPoint,
      tip: result.tip,
      reversed_score: result.reversed_score,
    }
  }
  return reverseScore
}

export function lookupActionFormula(args: {
  action_name: string
  version: string
}) {
  let { action_name, version } = args
  let formula = Object.values(ActionFormula).find(
    formula => formula.action_name == action_name && formula.version == version,
  )
  if (!formula) {
    throw new Error(
      `no formula for action name: ${action_name}, version: ${version}`,
    )
  }
  return formula
}

export function getActiveActionFormula(args: { action_name: string }) {
  let formulas = Object.values(ActionFormula).filter(
    (formula: ActionFormula) =>
      formula.action_name == args.action_name && formula.active,
  )
  if (formulas.length == 0) {
    throw new Error(`no active formula for action name: ${args.action_name}`)
  }
  if (formulas.length > 1) {
    throw new Error(
      `multiple active formulas for action name: ${args.action_name}`,
    )
  }
  return formulas[0] as ActionFormula
}

export function hasActiveFormula(args: { action_name: string }) {
  try {
    getActiveActionFormula(args)
    return true
  } catch (error) {
    return false
  }
}

export function calcActionScore(args: {
  action_name: ActionName
  context: ActionContext
}): { score: number | null; action_name: ActionName; version: string } {
  let { action_name, context } = args

  let formula = getActiveActionFormula({ action_name })

  let score = formula.calcScore(context)

  return { score, action_name: formula.action_name, version: formula.version }
}

export function actionContextToPixelUnit(args: {
  context: ActionContext
  canvas: HTMLCanvasElement
}): ActionContext {
  let { faceLandmarks, faceBlendshapes, jawLandmark, tongueLandmark } =
    args.context
  let { width, height } = args.canvas
  return {
    faceLandmarks: faceLandmarks.map(normalized =>
      landmarkToPixelUnit({
        normalized,
        width,
        height,
      }),
    ),
    faceBlendshapes: faceBlendshapes,
    jawLandmark: {
      jaw_region: jawLandmark.jaw_region
        ? cropRegionToPixelUnit({
            cropRegion: jawLandmark.jaw_region,
            width,
            height,
          })
        : undefined,
      jaw_bottom: jawLandmark.jaw_bottom
        ? boundingBoxToPixelUnit({
            boundingBox: jawLandmark.jaw_bottom,
            width,
            height,
          })
        : undefined,
    },
    tongueLandmark: {
      mouth_region: tongueLandmark.mouth_region
        ? cropRegionToPixelUnit({
            cropRegion: tongueLandmark.mouth_region,
            width,
            height,
          })
        : undefined,
      tongue_tip: tongueLandmark.tongue_tip
        ? boundingBoxToPixelUnit({
            boundingBox: tongueLandmark.tongue_tip,
            width,
            height,
          })
        : undefined,
    },
  }
}

function landmarkToPixelUnit(args: {
  normalized: NormalizedLandmark
  width: number
  height: number
}): NormalizedLandmark {
  let { normalized, width, height } = args
  return {
    x: normalized.x * width,
    y: normalized.y * height,
    z: normalized.z * Math.sqrt(width * height),
    visibility: normalized.visibility,
  }
}

function landmarkToNormalizedUnit(args: {
  pixel: NormalizedLandmark
  width: number
  height: number
}): NormalizedLandmark {
  let { pixel, width, height } = args
  return {
    x: pixel.x / width,
    y: pixel.y / height,
    z: pixel.z / Math.sqrt(width * height),
    visibility: pixel.visibility,
  }
}

function cropRegionToPixelUnit(args: {
  cropRegion: CropRegion
  width: number
  height: number
}): CropRegion {
  let { cropRegion, width, height } = args
  return {
    left: cropRegion.left * width,
    right: cropRegion.right * width,
    top: cropRegion.top * height,
    bottom: cropRegion.bottom * height,
  }
}

function boundingBoxToPixelUnit(args: {
  boundingBox: BoundingBox
  width: number
  height: number
}): BoundingBox {
  let { boundingBox, width, height } = args
  return {
    center: landmarkToPixelUnit({
      normalized: boundingBox.center,
      width,
      height,
    }),
    confidence: boundingBox.confidence,
    width: boundingBox.width * width,
    height: boundingBox.height * height,
  }
}

export function calcMidpoint(
  p1: NormalizedLandmark,
  p2: NormalizedLandmark,
): NormalizedLandmark {
  let x = (p1.x + p2.x) / 2
  let y = (p1.y + p2.y) / 2
  let z = (p1.z + p2.z) / 2
  let visibility = (p1.visibility + p2.visibility) / 2
  return { x, y, z, visibility }
}

export function calcDistance(p1: NormalizedLandmark, p2: NormalizedLandmark) {
  let dx = p1.x - p2.x
  let dy = p1.y - p2.y
  let dz = p1.z - p2.z
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

function testPerpendicularPoint() {
  function test(args: {
    left: { x: number; y: number }
    right: { x: number; y: number }
    tip: { x: number; y: number }
    intersectionPoint: { x: number; y: number }
  }) {
    let { left, right, tip } = args
    let z = 0
    let visibility = 1
    let result = calcPerpendicularPoint(
      [
        { x: left.x, y: left.y, z, visibility },
        { x: right.x, y: right.y, z, visibility },
      ],
      { x: tip.x, y: tip.y, z, visibility },
    )
    console.log('test:', { args, result })
    if (
      result.intersectionPoint.x != args.intersectionPoint.x ||
      result.intersectionPoint.y != args.intersectionPoint.y
    ) {
      console.error('intersectionPoint mismatch')
      debugger
    }
    let distance = calcDistance(
      { x: tip.x, y: tip.y, z, visibility },
      result.intersectionPoint,
    )
    if (distance != result.distance) {
      console.error('distance mismatch')
      debugger
    }
  }

  /* case 1: slope of 1 */
  test({
    left: { x: 1, y: 0 },
    right: { x: 2, y: 1 },
    tip: { x: 0, y: 1 },
    intersectionPoint: { x: 1, y: 0 },
  })

  /* case 2: slope of 2 */
  test({
    left: { x: 1, y: 0 },
    right: { x: 2, y: 1 },
    tip: { x: 0, y: 3 },
    intersectionPoint: { x: 2, y: 1 },
  })

  /* case 3: horizontal line */
  test({
    left: { x: -1, y: 0 },
    right: { x: +1, y: 0 },
    tip: { x: 0.5, y: -0.5 },
    intersectionPoint: { x: 0.5, y: 0 },
  })

  /* case 4: vertical line */
  test({
    left: { x: 0, y: -1 },
    right: { x: 0, y: +1 },
    tip: { x: +0.5, y: 0.5 },
    intersectionPoint: { x: 0, y: 0.5 },
  })
}

// testPerpendicularPoint()

function calcPerpendicularPoint(
  linePoints: [NormalizedLandmark, NormalizedLandmark],
  tipPoint: NormalizedLandmark,
) {
  /* coordinate of intersection point */
  var x: number
  var y: number

  // check if x are the same
  if (linePoints[0].x == linePoints[1].x) {
    x = linePoints[0].x
    y = tipPoint.y
  }
  // check if y are the same
  else if (linePoints[0].y == linePoints[1].y) {
    y = linePoints[0].y
    x = tipPoint.x
  }
  // x and y are different, it's a sloppy line
  else {
    let referenceLine = calcLineParameter(linePoints)
    let perpendicularLine = calcPerpendicularLine(referenceLine, tipPoint)
    var { x, y } = calcIntersection(referenceLine, perpendicularLine)
  }
  let intersectionPoint: NormalizedLandmark = {
    x,
    y,
    z: tipPoint.z,
    visibility: tipPoint.visibility,
  }
  let distance = calcDistance(tipPoint, intersectionPoint)
  return { distance, intersectionPoint }
}

type LineParameter = {
  m: number
  c: number
}

function calcLineParameter(
  line: [NormalizedLandmark, NormalizedLandmark],
): LineParameter {
  let [a, b] = line
  let dx = b.x - a.x
  let dy = b.y - a.y
  if (dx == 0) {
    throw new Error('slope is infinite')
  }
  let m = dy / dx
  let c = calcLineC({ m, x: a.x, y: a.y })
  return { m, c }
}

function calcLineC(args: { m: number; x: number; y: number }) {
  let { m, x, y } = args
  /**
   * y = mx + c
   * c = y - mx
   */
  let c = y - m * x
  return c
}

function calcPerpendicularLine(
  line: LineParameter,
  point: NormalizedLandmark,
): LineParameter {
  if (line.m == 0) {
    throw new Error('slope is infinite')
  }
  let m = -1 / line.m
  let c = calcLineC({ m, x: point.x, y: point.y })
  return { m, c }
}

// y = mx + c
export function calcY(args: { line: LineParameter; x: number }) {
  let {
    line: { m, c },
    x,
  } = args
  let y = m * x + c
  return y
}

export function calcX(args: { line: LineParameter; y: number }) {
  let {
    line: { m, c },
    y,
  } = args
  /**
   * y = mx + c
   * x = (y - c) / m
   */
  let x = (y - c) / m
  return x
}
function calcIntersection(line1: LineParameter, line2: LineParameter) {
  /**
   * y = m1x + c1
   * y = m2x + c2
   *
   * m1x + c1 = m2x + c2
   * x(m1 - m2) = c2 - c1
   * x = (c2 - c1) / (m1 - m2)
   */
  let x = (line2.c - line1.c) / (line1.m - line2.m)
  let y = calcY({ line: line1, x })
  return { x, y }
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

export function drawActionFormula(
  formula: ActionFormula,
  actionContext: ActionContext,
  canvas: HTMLCanvasElement,
  drawingUtils: DrawingUtils,
  options?: {
    /* 0 to 1 */
    opacity?: number
  },
) {
  let opacity = options?.opacity ?? 1
  let { width, height } = canvas
  let landmarks = actionContext.faceLandmarks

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
      drawingUtils.drawConnectors(
        landmarks.map(pixel =>
          landmarkToNormalizedUnit({ pixel, width, height }),
        ),
        connections,
        {
          color: color + alpha,
          lineWidth: 8 * (line.width ?? 1),
        },
      )
    }

    if ('calc_lines' in line) {
      let lines = line.calc_lines(actionContext)
      let points: NormalizedLandmark[] = []
      let connections: { start: number; end: number }[] = []
      let index = 0
      for (let [start, end] of lines) {
        points.push(start)
        points.push(end)
        connections.push({ start: index, end: index + 1 })
        index += 2
      }
      drawingUtils.drawConnectors(
        points.map(pixel => landmarkToNormalizedUnit({ pixel, width, height })),
        connections,
        {
          color: color + alpha,
          lineWidth: 8 * (line.width ?? 1),
        },
      )
    }
  }
}
