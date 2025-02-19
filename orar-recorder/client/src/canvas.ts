import { DrawingUtils } from '@mediapipe/tasks-vision'

export function createCanvas(styles: Partial<CSSStyleDeclaration> = {}) {
  let canvas = document.createElement('canvas')
  let context = canvas.getContext('2d')
  if (!context) {
    throw new Error('2d context is not supported')
  }
  Object.assign(canvas.style, styles)
  return { canvas, context }
}

export function createFaceLandmarksCanvas(
  styles: Partial<CSSStyleDeclaration> = {},
) {
  let { canvas, context } = createCanvas(styles)
  let drawingUtils = new DrawingUtils(context)
  return { canvas, context, drawingUtils }
}
