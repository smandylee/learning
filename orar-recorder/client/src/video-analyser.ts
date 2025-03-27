import {
  ActionContext,
  actionContextToPixelUnit,
  ActionFormula,
} from './action-analyser'
import { getVideoForScoreAnalysis, saveScoreAnalysisResult } from './api/action'
import { detectFaceLandmarks, drawFaceLandmarks } from './face-landmarker'
import { getFaceLandmarker } from './singleton'
import { createFaceLandmarksCanvas, DrawingContext } from './canvas'
import {
  createTongueLandmarker,
  detectTongueLandmarks,
  drawTongueLandmarks,
  TongueLandmarkerResult,
} from './tongue-landmarker'
import { showError } from './alert'
import { uploadSnapshot } from './video'
import {
  createJawLandmarker,
  detectJawLandmarks,
  JawLandmarkerResult,
} from './jaw-landmarker'

let isActivated =
  location.origin.includes('localhost') &&
  location.search.includes('mode=video-analyser')

/* show loading progress of face landmarker */
if (isActivated) {
  let text = document.createElement('div')
  text.textContent = `Loading face landmarker...`
  document.body.prepend(text)
  getFaceLandmarker({ runningMode: 'VIDEO' }).finally(() => {
    text.remove()
  })
}

/* init singletons */
if (isActivated) {
  let drawingContext = createFaceLandmarksCanvas()
  let { canvas } = drawingContext
  document.body.appendChild(canvas)
  canvas.style.position = 'fixed'
  canvas.style.pointerEvents = 'none'

  document.body.addEventListener('click', event => {
    let target = event.target as HTMLElement
    if (target == document.body || target.closest('.app')) {
      document.body.classList.toggle('paused')
    }

    if (!isPaused()) return

    let dialog = document.createElement('dialog')
    dialog.innerHTML = `
      <p> Video analysis is paused</p>
      <p>The result will not be saved</p>
      <p>Do not resume when the video is still playing</p>
      <button class="resumeBtn">Resume</button>
    `
    document.body.appendChild(dialog)
    dialog.showModal()
    dialog.querySelector('.resumeBtn')!.addEventListener('click', () => {
      dialog.remove()
      document.body.classList.remove('paused')
      refreshTimer = start()
    })
    clearTimeout(refreshTimer)
  })

  function start() {
    main({ drawingContext }).catch(error => {
      console.error(error)
      showError({
        title: 'Failed to analyze video',
        message: String(error),
      })
    })
    let refreshTimer = setTimeout(
      () => {
        location.reload()
      },
      1000 * 7 * 20,
    )
    return refreshTimer
  }

  let refreshTimer = start()

  // refresh the page to avoid getting stuck on video loading, in unsupervised mode
}

function isPaused() {
  return document.body.classList.contains('paused')
}

async function analyzeVideo(args: {
  formula: ActionFormula
  filename: string
  drawingContext: DrawingContext
}) {
  let { formula } = args
  let { canvas, context, drawingUtils } = args.drawingContext

  let faceLandmarker = await getFaceLandmarker({ runningMode: 'VIDEO' })
  let tongueLandmarker = formula.is_tongue
    ? await createTongueLandmarker()
    : null
  let jawLandmarker = formula.is_jaw ? await createJawLandmarker() : null

  let video = document.createElement('video')
  video.style.maxWidth = 'calc(100dvw - 1rem)'
  video.style.maxHeight = 'calc(100dvh - 2rem)'
  video.muted = true
  video.playsInline = true
  video.controls = true
  document.body.prepend(video)

  let snapshot_canvas = document.createElement('canvas')
  let snapshot_context = snapshot_canvas.getContext('2d')!

  function takeSnapshot() {
    if (snapshot_canvas.width != video.videoWidth) {
      snapshot_canvas.width = video.videoWidth
    }
    if (snapshot_canvas.height != video.videoHeight) {
      snapshot_canvas.height = video.videoHeight
    }
    snapshot_context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight)
  }

  let text = document.createElement('div')
  text.textContent = `Loading video: ${args.filename}`
  document.body.prepend(text)

  let src = args.filename[0] == '/' ? args.filename : `/videos/${args.filename}`
  console.log('preload video, src:', src)

  /* warm up the face landmarker */
  let framesDrawn = 0
  canvas.hidden = false
  let lastDrawnTime = 0
  async function detectAndDraw() {
    if (video.currentTime <= lastDrawnTime) {
      drawTimer = requestAnimationFrame(detectAndDraw)
      return
    }

    takeSnapshot()
    let faceLandmarkResult = detectFaceLandmarks(
      faceLandmarker,
      snapshot_canvas,
    )
    if (faceLandmarkResult.faceLandmarks.length == 0) {
      drawTimer = requestAnimationFrame(detectAndDraw)
      return
    }

    let tongueLandmarkResult: TongueLandmarkerResult = tongueLandmarker
      ? await detectTongueLandmarks(
          tongueLandmarker,
          faceLandmarkResult,
          snapshot_canvas,
          { width: snapshot_canvas.width, height: snapshot_canvas.height },
        )
      : {}

    let jawLandmarkResult: JawLandmarkerResult = jawLandmarker
      ? await detectJawLandmarks(
          jawLandmarker,
          faceLandmarkResult,
          snapshot_canvas,
          { width: snapshot_canvas.width, height: snapshot_canvas.height },
        )
      : {}

    let rect = video.getBoundingClientRect()
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.style.left = `${rect.left}px`
    canvas.style.top = `${rect.top}px`
    canvas.style.width = `${rect.width}px`
    canvas.style.height = `${rect.height}px`

    drawFaceLandmarks(faceLandmarkResult, drawingUtils)
    if (tongueLandmarker) {
      drawTongueLandmarks(tongueLandmarkResult, args.drawingContext)
    }

    framesDrawn++
    lastDrawnTime = video.currentTime
    drawTimer = requestAnimationFrame(detectAndDraw)
  }
  let drawTimer = requestAnimationFrame(detectAndDraw)

  /* preload video */
  let timer = setInterval(() => {
    let i = f2(video.currentTime)
    let n = f2(video.duration)
    let percentage = f2((video.currentTime / video.duration) * 100)
    text.textContent = `Loading video: ${args.filename}: ${i}/${n} (${percentage}%)`
  }, 33)
  await new Promise(resolve => {
    video.onended = resolve
    video.src = src
    video.playbackRate = 16
    video.currentTime = 0
    video.play()
  })

  /* ensure the landmarker is warmed up */
  await new Promise<void>(resolve => {
    video.currentTime = 0
    video.play()
    function check() {
      if (framesDrawn == 0) {
        return requestAnimationFrame(check)
      }
      context.clearRect(0, 0, canvas.width, canvas.height)
      canvas.hidden = true
      resolve()
    }
    check()
  })
  cancelAnimationFrame(drawTimer)
  console.log('landmarker warmed up', { framesDrawn })

  /* rewind to the beginning */
  console.log('video ready:', { duration: video.duration })
  await new Promise(resolve => {
    video.onseeked = resolve
    video.playbackRate = 1
    video.currentTime = 0
    video.play()
  })
  clearInterval(timer)

  let score_min = Infinity
  let score_max = -Infinity
  let score_min_dataUrl = ''
  let score_max_dataUrl = ''
  let detected_frames = 0
  let frames = 0
  let last_timestamp = 0

  /* analyze video */
  timer = setInterval(() => {
    let i = f2(video.currentTime)
    let n = f2(video.duration)
    let percentage = f2((video.currentTime / video.duration) * 100)
    let fps = f2(frames / video.currentTime)
    text.textContent = `Analyzing video: ${args.filename}: ${i}/${n} (${percentage}%) ${frames} frames (${fps} FPS)`
  }, 500)
  for (
    ;
    video.currentTime < video.duration;
    await new Promise(resolve => requestAnimationFrame(resolve))
  ) {
    if (video.currentTime <= last_timestamp) {
      continue
    }
    frames++
    takeSnapshot()
    last_timestamp = video.currentTime
    let faceLandmarkResult = detectFaceLandmarks(
      faceLandmarker,
      snapshot_canvas,
    )
    if (faceLandmarkResult.faceLandmarks.length == 0) continue

    let tongueLandmarkResult: TongueLandmarkerResult = tongueLandmarker
      ? await detectTongueLandmarks(
          tongueLandmarker,
          faceLandmarkResult,
          snapshot_canvas,
          { width: snapshot_canvas.width, height: snapshot_canvas.height },
        )
      : {}
    if (tongueLandmarker && !tongueLandmarkResult.tongue_tip) continue

    let jawLandmarkResult: JawLandmarkerResult = jawLandmarker
      ? await detectJawLandmarks(
          jawLandmarker,
          faceLandmarkResult,
          snapshot_canvas,
          { width: snapshot_canvas.width, height: snapshot_canvas.height },
        )
      : {}
    if (jawLandmarker && !jawLandmarkResult.jaw_bottom) continue

    /**
     * benchmark of snapshot_canvas.toDataURL()
     * - image/jpeg -> 7.8ms
     * - image/png -> 33ms
     * - image/webp -> 44ms
     */

    let actionContext: ActionContext = {
      faceLandmarks: faceLandmarkResult.faceLandmarks[0],
      faceBlendshapes: faceLandmarkResult.faceBlendshapes[0],
      tongueLandmark: tongueLandmarkResult,
      jawLandmark: jawLandmarkResult,
    }
    actionContext = actionContextToPixelUnit({
      context: actionContext,
      canvas: snapshot_canvas,
    })
    let score = formula.calcScore(actionContext)
    if (score != null && score < score_min) {
      score_min = score
      score_min_dataUrl = snapshot_canvas.toDataURL('image/jpeg')
      detected_frames++
    }
    if (score != null && score > score_max) {
      score_max = score
      score_max_dataUrl = snapshot_canvas.toDataURL('image/jpeg')
      detected_frames++
    }
  }
  clearInterval(timer)

  let fps = frames / video.duration
  console.log('video analysis done', { fps, frames, duration: video.duration })
  let min_fps = 10
  min_fps = 3 // lower fps for tongue
  if (fps < min_fps) {
    throw new Error('FPS is too low')
  }

  let score = null

  if (detected_frames > 0) {
    score = {
      min: score_min,
      max: score_max,
      min_dataUrl: score_min_dataUrl,
      max_dataUrl: score_max_dataUrl,
    }
  }

  video.remove()
  text.remove()

  return { score, frames, fps }
}

function f2(x: number): string {
  return x.toFixed(2)
}

async function local_analysis(input: {
  formula: ActionFormula
  drawingContext: DrawingContext
}) {
  let { formula, drawingContext } = input
  let { action_name, version } = formula
  for (;;) {
    console.log('getting video for analysis:', input)
    let json = await getVideoForScoreAnalysis({
      query: { action_name, version },
    })
    if (!json.video) {
      break
    }
    // TODO handle multi formula versions for face-at-rest videos
    let { score, frames, fps } = await analyzeVideo({
      formula,
      filename: json.video.filename,
      drawingContext,
    })
    if (isPaused()) return
    console.log('analyzed video:', {
      action_name,
      version,
      action_sample_id: json.video.action_sample_id,
      score,
      frames,
      fps,
    })
    await saveScoreAnalysisResult({
      body: {
        action_sample_id: json.video.action_sample_id,
        action_name,
        version,
        frames,
        fps,
        score: score
          ? {
              min: score.min,
              max: score.max,
              min_file_id: await uploadSnapshot(score.min_dataUrl),
              max_file_id: await uploadSnapshot(score.max_dataUrl),
            }
          : null,
      },
    })
  }
}

async function main(args: { drawingContext: DrawingContext }) {
  // facial actions
  // let recorder_action_ids = [3, 4, 5, 6, 7, 2, 12]
  // tongue actions
  // let recorder_action_ids = [10]
  // let recorder_action_ids = [3, 4, 5, 6, 8, 9, 10, 11]

  let formulas: ActionFormula[] = [
    /* jaw */
    // ActionFormula.open_mouth_v5,

    /* lip retraction */
    ActionFormula.lip_retraction_v4,

    /* tongue t2 */
    // ActionFormula.tongue_up_t2,
    // ActionFormula.tongue_down_t2,
    // ActionFormula.tongue_left_t2,
    // ActionFormula.tongue_right_t2,

    /* tongue t3 */
    // ActionFormula.tongue_up_t3,
    // ActionFormula.tongue_down_t3,
    // ActionFormula.tongue_left_t3,
    // ActionFormula.tongue_right_t3,

    /* tongue t4 */
    ActionFormula.tongue_left_t4,
    ActionFormula.tongue_right_t4,
    ActionFormula.tongue_up_t4,
    ActionFormula.tongue_down_t4,

    /* DDK */
    // TODO call python API
  ]

  // e.g. "MacIntel", "Win32", "Linux x86_64", "Linux armv81".
  let runner = navigator.platform

  // let different runner process different videos in parallel
  if (runner.includes('Mac')) {
    formulas.reverse()
  }

  for (let formula of formulas) {
    await local_analysis({
      formula,
      drawingContext: args.drawingContext,
    })
    if (isPaused()) return
  }
}
