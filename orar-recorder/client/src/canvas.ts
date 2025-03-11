import { DrawingUtils, NormalizedLandmark } from '@mediapipe/tasks-vision'

export type CanvasContext = {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
}

export function createCanvas(styles: Partial<CSSStyleDeclaration> = {}) {
  let canvas = document.createElement('canvas')
  let context = canvas.getContext('2d')
  if (!context) {
    throw new Error('2d context is not supported')
  }
  Object.assign(canvas.style, styles)
  return { canvas, context }
}

export type DrawingContext = CanvasContext & {
  drawingUtils: DrawingUtils
}

export function createFaceLandmarksCanvas(
  styles: Partial<CSSStyleDeclaration> = {},
): DrawingContext {
  let { canvas, context } = createCanvas(styles)
  let drawingUtils = new DrawingUtils(context)
  return { canvas, context, drawingUtils }
}

export function drawKeypoint(
  { canvas, context }: CanvasContext,
  keypoint: {
    center: NormalizedLandmark
    width: number
    height: number
  },
  options: {
    strokeColor: string
    lineWidth: number
  },
) {
  let x = keypoint.center.x * canvas.width
  let y = keypoint.center.y * canvas.height
  let width = keypoint.width * canvas.width
  let height = keypoint.height * canvas.height
  let left = x - width / 2
  let top = y - height / 2
  let right = left + width
  let bottom = top + height

  context.strokeStyle = options.strokeColor
  context.lineWidth = options.lineWidth
  context.beginPath()

  context.moveTo(left, y)
  context.lineTo(right, y)

  context.moveTo(x, top)
  context.lineTo(x, bottom)

  context.stroke()
}
