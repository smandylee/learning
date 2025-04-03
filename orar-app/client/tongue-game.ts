import { NormalizedLandmark } from '@mediapipe/tasks-vision'
import {
  ActionContext,
  ActionFormula,
  ActionName,
  calcDistance,
  calcMidpoint,
} from './action-analyser.js'
import { FaceLandmarkerIndex as Index } from './face-landmarker.js'
import { WindowStub } from './internal.js'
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
  middle: NormalizedLandmark
  actionContext: ActionContext
  targetScore: {
    lower_bound: number
    upper_bound: number
  }
  tongue_tip: NormalizedLandmark
  tongue_radius: number
}) {
  let {
    action_name,
    middle,
    actionContext,
    targetScore,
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

  let cx = middle.x
  let cy = middle.y
  let ref = tongue_tip || middle
  // let mouth_width =
  //   calcDistance(
  //     faceLandmarks[Index.outer_lip_left_middle],
  //     faceLandmarks[Index.outer_lip_right_middle],
  //   ) * 0.5
  // let mouth_height =
  //   calcDistance(
  //     faceLandmarks[Index.lower_lip_bottom_middle],
  //     faceLandmarks[Index.jaw_bottom],
  //   ) * 0.5
  function calcScore(dx: number, dy: number) {
    let x = cx + dx
    let y = cy + dy
    let score = formula.calcScore({
      faceLandmarks: actionContext.faceLandmarks,
      faceBlendshapes: actionContext.faceBlendshapes,
      tongueLandmark: {
        tongue_tip: {
          center: {
            x,
            y,
            z: ref.z,
            visibility: ref.visibility,
          },
          width: 1,
          height: 1,
          confidence: 1,
        },
      },
      jawLandmark: actionContext.jawLandmark,
    })
    return score!
  }
  // TODO use binary search

  let delta = 0
  let step = calcScore(-1, -1) < calcScore(1, 1) ? 1 : -1
  let trial = 0
  let max_trial = 1000

  let target_score = Random.nextFloat(
    targetScore.lower_bound,
    targetScore.upper_bound,
  )
  let dx = 0
  let dy = 0
  for (;;) {
    let score = calcScore(delta, delta)
    let diff = Math.abs(score - target_score)
    let max_diff = (targetScore.upper_bound - targetScore.lower_bound) * 0.5

    // check if the score is too low
    if (score < target_score && diff > max_diff) {
      delta += step
      continue
    }

    // check if the score is too high
    if (score > target_score && diff > max_diff) {
      delta -= step
      continue
    }

    // random pick the y based on the x
    // TODO swap the x-y axis based on the action_name

    let radius_ratio = 3
    let x_to_y_rate = 0.5
    let y_to_x_rate = 0.8

    if (main_dir == 'x') {
      dx = delta
      dy = Math.abs(dx * x_to_y_rate)
      let up_distance = calcDistance2D(tongue_tip, {
        x: cx + dx,
        y: cy + dy,
      })
      let down_distance = calcDistance2D(tongue_tip, {
        x: cx + dx,
        y: cy - dy,
      })
      if (up_distance < down_distance) {
        dy = -dy
      }
    } else {
      dy = delta
      dx = Math.abs(dy * y_to_x_rate)
      let left_distance = calcDistance2D(tongue_tip, {
        x: cx - dx,
        y: cy + dy,
      })
      let right_distance = calcDistance2D(tongue_tip, {
        x: cx + dx,
        y: cy + dy,
      })
      if (left_distance > right_distance) {
        dx = -dx
      }
    }

    // check if the new target is too close to the current position
    if (
      trial < max_trial &&
      isClose({
        tongue_tip,
        tongue_radius: tongue_radius * radius_ratio,
        target: { x: cx + dx, y: cy + dy },
      })
    ) {
      trial++
      continue
    }

    break
  }

  for (let rice of all) {
    rice.style.opacity = '0'
  }
  image.style.opacity = '1'

  // TODO timeout and reduce difficulty in next round
  let start_time = Date.now()

  return { image, dx, dy, start_time }
}

export function tongueGameTick(args: {
  action_name: ActionName
  actionContext: ActionContext
  score: number | null
  scoreMean: number
  scoreDeviation: number
  videoRect: DOMRect
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  targetScore: {
    lower_bound: number
    upper_bound: number
  }
}) {
  let { action_name, videoRect, canvas, context, actionContext } = args

  let scale = videoRect.width / canvas.width

  let { faceLandmarks } = actionContext
  let tongue = actionContext.tongueLandmark.tongue_tip

  let { middle } = calcMouthPoint(action_name, faceLandmarks)

  win.tongue_game_state ||= {
    rice: null,
  }
  let state = win.tongue_game_state

  if (!tongue) {
    if (state.rice) {
      // state.rice.image.style.opacity = '0'
      // state.rice = null
    }
    return
  }

  let tongue_tip = tongue.center
  let tongue_scale = 1 / 3
  let tongue_width = tongue.width * tongue_scale
  let tongue_height = tongue.height * tongue_scale
  let tongue_radius = Math.sqrt(tongue_width ** 2 + tongue_height ** 2)

  // create new target if there's no target
  state.rice ||= createNewTarget({
    action_name,
    middle,
    actionContext,
    targetScore: args.targetScore,
    tongue_tip,
    tongue_radius,
  })
  let rice = state.rice

  // draw the rice
  let rice_x = middle.x + rice.dx
  let rice_y = middle.y + rice.dy
  rice.image.style.left = rice_x * scale + 'px'
  rice.image.style.top = rice_y * scale + 'px'
  rice.image.style.opacity = '1'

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
    target: { x: rice_x, y: rice_y },
  })
  if (is_hit) {
    hitTarget()
    state.rice = null
  }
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

export function tongueGameTic_dom(args: {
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
