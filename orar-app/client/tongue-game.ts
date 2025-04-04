import { NormalizedLandmark } from '@mediapipe/tasks-vision'
import {
  ActionContext,
  ActionFormula,
  ActionName,
  calcDistance,
  calcMidpoint,
  calcX,
  calcY,
  TongueFormulaReverseScoreResult,
} from './action-analyser.js'
import { FaceLandmarkerIndex as Index } from './face-landmarker.js'
import { TongueGameState, WindowStub } from './internal.js'
import { Random } from '@beenotung/tslib/random.js'

let win = window as any as WindowStub

/* container of the display area */
declare var tongueGameContainer: HTMLElement

/* for demo */
declare var rice: HTMLImageElement

/* left-right */
declare var tongue_rice: HTMLImageElement
declare var tongue_cake: HTMLImageElement
declare var tongue_donut: HTMLImageElement

/* up-down */
declare var tongue_candy: HTMLImageElement
declare var tongue_marshmallow: HTMLImageElement
declare var tongue_lollipop: HTMLImageElement

/* sound effect */
declare var tongue_audio: HTMLAudioElement

export function tongueGameInit(videoRect: DOMRect) {
  tongueGameContainer.hidden = false
  tongueGameContainer.style.width = videoRect.width + 'px'
  tongueGameContainer.style.height = videoRect.height + 'px'
  tongueGameContainer.style.left = videoRect.left + 'px'
  win.tongue_game_state = undefined
}

export function tongueGameTeardown() {
  tongueGameContainer.hidden = true
}

function hitTarget() {
  tongue_audio.currentTime = 0
  tongue_audio.play()
}

function createNewTarget(args: {
  action_name: ActionName
  actionContext: ActionContext
  targetScore: number
  middle: NormalizedLandmark
  tongue_tip: NormalizedLandmark
  tongue_radius: number
  formula: ActionFormula
}) {
  let {
    action_name,
    actionContext,
    targetScore,
    middle,
    tongue_tip,
    tongue_radius,
  } = args
  let { faceLandmarks } = actionContext

  let all = [
    tongue_rice,
    tongue_cake,
    tongue_donut,
    tongue_candy,
    tongue_marshmallow,
    tongue_lollipop,
  ]
  let left_right = [tongue_rice, tongue_cake, tongue_donut]
  let up_down = [tongue_candy, tongue_marshmallow, tongue_lollipop]

  let formula: ActionFormula
  let image: HTMLImageElement | null = null
  let main_dir: 'x' | 'y'
  switch (action_name) {
    case 'Tongue Up': {
      formula = ActionFormula.tongue_up_t4
      image = Random.element(up_down)
      main_dir = 'y'
      break
    }
    case 'Tongue Down': {
      formula = ActionFormula.tongue_down_t4
      image = Random.element(up_down)
      main_dir = 'y'
      break
    }
    case 'Tongue Left': {
      formula = ActionFormula.tongue_left_t4
      image = Random.element(left_right)
      main_dir = 'x'
      break
    }
    case 'Tongue Right': {
      formula = ActionFormula.tongue_right_t4
      image = Random.element(left_right)
      main_dir = 'x'
      break
    }
    default:
      throw new Error(`unknown tongue action: ${action_name}`)
  }

  let result = formula.reverseScore!(
    actionContext,
    targetScore,
  ) as TongueFormulaReverseScoreResult

  let x = 0
  let y = 0

  let x_variant =
    calcDistance(
      faceLandmarks[Index.left_eye_inner],
      faceLandmarks[Index.right_eye_inner],
    ) * 1.0

  function rollDice(calcXY: () => void) {
    let max_trial = 1000
    for (let i = 0; i < max_trial; i++) {
      calcXY()
      let distance = calcDistance2D(tongue_tip, { x, y })
      if (distance > tongue_radius) {
        break
      }
    }
  }

  switch (action_name) {
    case 'Tongue Up': {
      /* partially move y toward center of the mouth, then move x randomly */
      let y_variant =
        calcDistance(
          faceLandmarks[Index.philtrum_middle],
          faceLandmarks[Index.upper_lip_top_middle],
        ) * 3
      rollDice(() => {
        y = result.tip.y + Math.random() * y_variant
        x = calcX({ line: result.movementLine, y })
      })
      break
    }
    case 'Tongue Down': {
      /* partially move y toward center of the mouth, then move x randomly */
      let y_variant =
        calcDistance(
          faceLandmarks[Index.jaw_top],
          faceLandmarks[Index.jaw_bottom],
        ) * 2.0
      rollDice(() => {
        y = result.tip.y - Math.random() * y_variant
        x = calcX({ line: result.movementLine, y })
      })
      break
    }
    case 'Tongue Left': {
      /* partially move x toward center of the mouth, then move y randomly */
      rollDice(() => {
        x = result.tip.x - Math.random() * x_variant
        y = calcY({ line: result.movementLine, x })
      })
      break
    }
    case 'Tongue Right': {
      /* partially move x toward center of the mouth, then move y randomly */
      rollDice(() => {
        x = result.tip.x + Math.random() * x_variant
        y = calcY({ line: result.movementLine, x })
      })
      break
    }
  }

  /**
   * x = cx + dx
   * x - cx = dx
   */
  let dx = x - middle.x
  let dy = y - middle.y

  for (let rice of all) {
    rice.style.opacity = '0'
  }
  image.style.opacity = '1'

  // TODO timeout and reduce difficulty in next round
  let start_time = Date.now()

  return { image, dx, dy, start_time }
}

export function tongueGameTick(args: {
  formula: ActionFormula
  action_name: ActionName
  actionContext: ActionContext
  score: number | null
  scoreMean: number
  scoreDeviation: number
  videoRect: DOMRect
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  targetScore: number
  /* for zooming in the mouth region */
  shouldZoom: boolean
  bufferCanvas: HTMLCanvasElement
  zoomCanvas: HTMLCanvasElement
  zoomContext: CanvasRenderingContext2D
}) {
  let { action_name, videoRect, canvas, context, actionContext, shouldZoom } =
    args

  let scale = videoRect.width / canvas.width

  let { faceLandmarks } = actionContext
  let tongue = actionContext.tongueLandmark.tongue_tip
  let mouth_region = actionContext.tongueLandmark.mouth_region!

  let { middle } = calcMouthPoint(action_name, faceLandmarks)

  win.tongue_game_state ||= {
    rice: null,
  }
  let state = win.tongue_game_state

  function drawRice(rice: NonNullable<(typeof state)['rice']>) {
    let rice_x = middle.x + rice.dx
    let rice_y = middle.y + rice.dy

    if (!shouldZoom) {
      rice.image.style.left = rice_x * scale + 'px'
      rice.image.style.top = rice_y * scale + 'px'
      rice.image.style.opacity = '1'
      return
    }

    // copy to canvas for zooming
    let unit_size = calcDistance(
      faceLandmarks[Index.philtrum_middle],
      faceLandmarks[Index.upper_lip_top_middle],
    )
    let rice_width = unit_size * 3.0
    let rice_height =
      (rice_width / rice.image.naturalWidth) * rice.image.naturalHeight
    let rice_left = rice_x - rice_width / 2
    let rice_top = rice_y - rice_height / 2
    context.drawImage(
      rice.image,
      0,
      0,
      rice.image.naturalWidth,
      rice.image.naturalHeight,
      rice_left,
      rice_top,
      rice_width,
      rice_height,
    )
  }

  // copy from canvas to zoomCanvas, focus on the mouth region
  function drawMouth() {
    if (!shouldZoom) {
      return
    }
    let { bufferCanvas, zoomCanvas, zoomContext } = args

    // overlap the live camera
    zoomCanvas.style.left = '0px'
    zoomCanvas.style.width = '100%'
    zoomCanvas.style.height = videoRect.height + 'px'

    let width = mouth_region.right - mouth_region.left
    let height = mouth_region.bottom - mouth_region.top
    zoomCanvas.width = width
    zoomCanvas.height = height

    // fill the background with black, in case part of mouth is out of screen
    zoomContext.fillStyle = 'black'
    zoomContext.fillRect(0, 0, width, height)

    zoomContext.drawImage(
      bufferCanvas,
      mouth_region.left,
      mouth_region.top,
      width,
      height,
      0,
      0,
      width,
      height,
    )
    zoomContext.drawImage(
      canvas,
      mouth_region.left,
      mouth_region.top,
      width,
      height,
      0,
      0,
      width,
      height,
    )
  }

  let rice = state.rice

  // check if the rice is out of range
  if (rice && isRiceOutOfRange({ rice, middle, actionContext })) {
    rice = null
    state.rice = null
  }

  if (!tongue) {
    if (rice) {
      drawRice(rice)
      // state.rice.image.style.opacity = '0'
      // state.rice = null
    }
    drawMouth()
    return
  }

  let tongue_tip = tongue.center
  let tongue_scale = 1 / 3
  let tongue_width = tongue.width * tongue_scale
  let tongue_height = tongue.height * tongue_scale
  let tongue_radius = Math.sqrt(tongue_width ** 2 + tongue_height ** 2)

  // create new target if there's no target
  if (!rice) {
    rice = createNewTarget({
      formula: args.formula,
      action_name,
      middle,
      actionContext,
      targetScore: args.targetScore,
      tongue_tip,
      tongue_radius,
    })
    state.rice = rice
  }
  drawRice(rice)

  let draw_tongue = false
  draw_tongue = true

  // draw the tongue
  if (draw_tongue) {
    context.fillStyle = 'red'
    context.fillRect(
      tongue_tip.x - tongue_width / 2,
      tongue_tip.y - tongue_height / 2,
      tongue_width,
      tongue_height,
    )
  }

  // check if the target is hit
  let is_hit = isClose({
    tongue_tip,
    tongue_radius,
    target: { x: middle.x + rice.dx, y: middle.y + rice.dy },
  })
  if (is_hit) {
    hitTarget()
    state.rice = null
  }

  drawMouth()
}

function isRiceOutOfRange(args: {
  rice: NonNullable<TongueGameState['rice']>
  middle: NormalizedLandmark
  actionContext: ActionContext
}) {
  let { rice, middle, actionContext } = args

  let mouth_region = actionContext.tongueLandmark.mouth_region!

  let x = middle.x + rice.dx
  let y = middle.y + rice.dy

  return (
    x < mouth_region.left ||
    x > mouth_region.right ||
    y < mouth_region.top ||
    y > mouth_region.bottom
  )
}

function calcDistance2D(a: NormalizedLandmark, b: { x: number; y: number }) {
  return calcDistance(a, {
    x: b.x,
    y: b.y,
    z: a.z,
    visibility: a.visibility,
  })
}

function isClose(args: {
  tongue_tip: NormalizedLandmark
  tongue_radius: number
  target: { x: number; y: number }
}) {
  let { tongue_tip, tongue_radius, target } = args
  let distance = calcDistance2D(tongue_tip, target)
  return distance < tongue_radius
}

export function tongueGameTick_dom(args: {
  action_name: ActionName
  actionContext: ActionContext
  score: number | null
  targetScore: number
  scoreMean: number
  scoreDeviation: number
  videoRect: DOMRect
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
}) {
  let { action_name, videoRect, canvas, context } = args

  let scale = videoRect.width / canvas.width

  let { faceLandmarks, tongueLandmark } = args.actionContext

  let { middle } = calcMouthPoint(action_name, faceLandmarks)

  let unit_size =
    calcDistance(
      faceLandmarks[Index.philtrum_middle],
      faceLandmarks[Index.upper_lip_top_middle],
    ) * scale
  let rice_width = unit_size * 3.0
  let rice_height = (rice_width / rice.naturalWidth) * rice.naturalHeight

  let x = middle.x * scale
  let y = middle.y * scale

  let rice_left = x
  let rice_top = y

  rice.style.width = rice_width + 'px'
  rice.style.height = rice_height + 'px'
  rice.style.left = rice_left + 'px'
  rice.style.top = rice_top + 'px'
}

export function tongueGameTick_canvas(args: {
  action_name: ActionName
  actionContext: ActionContext
  score: number | null
  targetScore: number
  scoreMean: number
  scoreDeviation: number
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
}) {
  let { action_name, context } = args

  let { faceLandmarks, tongueLandmark } = args.actionContext

  let { middle } = calcMouthPoint(action_name, faceLandmarks)

  let unit_size = calcDistance(
    faceLandmarks[Index.philtrum_middle],
    faceLandmarks[Index.upper_lip_top_middle],
  )
  let rice_width = unit_size * 3.0
  let rice_height = (rice_width / rice.naturalWidth) * rice.naturalHeight

  let rice_left = middle.x - rice_width / 2
  let rice_top = middle.y - rice_height / 2

  context.drawImage(
    rice,
    0,
    0,
    rice.naturalWidth,
    rice.naturalHeight,
    rice_left,
    rice_top,
    rice_width,
    rice_height,
  )
}

function calcMouthPoint(
  action_name: ActionName,
  faceLandmarks: NormalizedLandmark[],
) {
  switch (action_name) {
    case 'Tongue Up':
    case 'Tongue Down': {
      // TODO
      let left = faceLandmarks[Index.outer_lip_left_middle]
      let right = faceLandmarks[Index.outer_lip_right_middle]
      let middle = calcMidpoint(left, right)
      return { middle }
    }
    case 'Tongue Left':
    case 'Tongue Right': {
      let up = faceLandmarks[Index.upper_lip_top_middle]
      let down = faceLandmarks[Index.lower_lip_top_middle]
      let middle = calcMidpoint(up, down)
      return { middle }
    }
    default:
      throw new Error(`unknown tongue action: ${action_name}`)
  }
}
