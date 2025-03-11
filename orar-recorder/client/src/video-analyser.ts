import { DrawingUtils, FaceLandmarker } from '@mediapipe/tasks-vision'
import { actionClassify, ActionId, calcActionScore } from './action-analyser'
import {
  getAnalysisResult,
  getJawVideoForAlternativeAnalysis,
  getVideoForAnalysis,
  saveAnalysisResult,
} from './api/action'
import { checkAdminPassword } from './api/auth'
import { uploadFiles } from './api/upload-files'
import { switchToLocalServer, switchToRemoteServer } from './api/utils'
import { detectFaceLandmarks, drawFaceLandmarks } from './face-landmarker'
import { check_admin_password_for_sync } from './utils'
import { getFaceLandmarker } from './singleton'
import { createFaceLandmarksCanvas } from './canvas'
import {
  createTongueLandmarker,
  detectTongueLandmarks,
  drawTongueLandmarks,
  TongueLandmarkerResult,
} from './tongue-landmarker'
import { showError } from './alert'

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
  let { canvas, context, drawingUtils } = createFaceLandmarksCanvas()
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
    main({ canvas, context, drawingUtils }).catch(error => {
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
  action_id: ActionId
  filename: string
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  drawingUtils: DrawingUtils
}) {
  let { canvas, context, drawingUtils } = args

  let actionType = actionClassify(args.action_id)

  let faceLandmarker = await getFaceLandmarker({ runningMode: 'VIDEO' })
  let tongueLandmarker =
    actionType == 'tongue' ? await createTongueLandmarker() : null

  let video = document.createElement('video')
  video.style.maxWidth = 'calc(100dvw - 1rem)'
  video.style.maxHeight = 'calc(100dvh - 2rem)'
  video.muted = true
  video.playsInline = true
  video.controls = true
  document.body.prepend(video)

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

    let faceLandmarkResult = detectFaceLandmarks(faceLandmarker, video)
    if (faceLandmarkResult.faceLandmarks.length == 0) {
      drawTimer = requestAnimationFrame(detectAndDraw)
      return
    }

    let tongueLandmarkResult: TongueLandmarkerResult = tongueLandmarker
      ? await detectTongueLandmarks(
          tongueLandmarker,
          faceLandmarkResult,
          video,
          video.videoWidth,
          video.videoHeight,
        )
      : { tongue_landmarks: [] }

    let rect = video.getBoundingClientRect()
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.style.left = `${rect.left}px`
    canvas.style.top = `${rect.top}px`
    canvas.style.width = `${rect.width}px`
    canvas.style.height = `${rect.height}px`

    drawFaceLandmarks(faceLandmarkResult, drawingUtils)
    if (tongueLandmarker) {
      drawTongueLandmarks(tongueLandmarkResult, drawingUtils)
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
  let score_min_time = NaN
  let score_max_time = NaN
  let score_min_blob = null
  let score_max_blob = null
  let version
  let frames = 0

  /* analyze video */
  timer = setInterval(() => {
    let i = f2(video.currentTime)
    let n = f2(video.duration)
    let percentage = f2((video.currentTime / video.duration) * 100)
    let fps = f2(frames / video.currentTime)
    text.textContent = `Analyzing video: ${args.filename}: ${i}/${n} (${percentage}%) ${frames} frames (${fps} FPS)`
  }, 500)
  for (; video.currentTime < video.duration; ) {
    frames++
    let frameTime = video.currentTime
    let faceLandmarkResult = detectFaceLandmarks(faceLandmarker, video)
    if (faceLandmarkResult.faceLandmarks.length != 0) {
      let tongueLandmarkResult: TongueLandmarkerResult = tongueLandmarker
        ? await detectTongueLandmarks(
            tongueLandmarker,
            faceLandmarkResult,
            video,
            video.videoWidth,
            video.videoHeight,
          )
        : { tongue_landmarks: [] }
      let scoreResult = calcActionScore({
        action_id: args.action_id,
        faceLandmarkResult,
        tongueLandmarkResult,
      })
      let score = scoreResult.score
      if (score < score_min) {
        score_min = score
        score_min_time = frameTime
        version = scoreResult.version
      }
      if (score > score_max) {
        score_max = score
        score_max_time = frameTime
        version = scoreResult.version
      }
    }
    await new Promise(resolve => requestAnimationFrame(resolve))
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

  if (version) {
    console.log('capture video frame, score_min_time:', score_min_time)
    score_min_blob = await captureVideoFrame({
      video,
      canvas,
      context,
      timestamp: score_min_time,
    })
    console.log('capture video frame, score_max_time:', score_max_time)
    score_max_blob = await captureVideoFrame({
      video,
      canvas,
      context,
      timestamp: score_max_time,
    })
    score = {
      version,
      min: score_min,
      max: score_max,
      min_blob: score_min_blob,
      max_blob: score_max_blob,
    }
  }

  video.remove()
  text.remove()

  return { score, frames, fps }
}

function f2(x: number): string {
  return x.toFixed(2)
}

async function captureVideoFrame(input: {
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  timestamp: number
}) {
  let { video, canvas, context, timestamp } = input
  return new Promise<Blob>((resolve, reject) => {
    video.onseeked = () => {
      video.onseeked = null
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(blob => {
        if (!blob) {
          reject(new Error('image/jpeg is not supported'))
        } else {
          resolve(blob)
        }
      }, 'image/jpeg')
    }
    video.playbackRate = 0.25
    video.currentTime = timestamp
  })
}

// let checking_recorder_action_id = 3

async function local_analysis(input: {
  recorder_action_id: number
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  drawingUtils: DrawingUtils
}) {
  for (;;) {
    console.log('getting video for analysis:', input)
    let json = await getVideoForAnalysis({
      query: { recorder_action_id: input.recorder_action_id },
    })
    if (!json.video) {
      break
    }
    let { score, frames, fps } = await analyzeVideo({
      action_id: json.video.action_id as ActionId,
      filename: json.video.filename,
      canvas: input.canvas,
      context: input.context,
      drawingUtils: input.drawingUtils,
    })
    if (isPaused()) return
    console.log('analyzed video:', {
      recorder_action_id: input.recorder_action_id,
      action_sample_id: json.video.action_sample_id,
      score,
      frames,
      fps,
    })
    async function uploadSnapshot(blob: Blob) {
      let files = await uploadFiles('sample', [
        new File([blob], 'snapshot.jpg', { type: 'image/jpeg' }),
      ])
      return files.files[0].id
    }
    await saveAnalysisResult({
      body: {
        action_sample_id: json.video.action_sample_id,
        frames,
        fps,
        score: score
          ? {
              version: score.version,
              min: score.min,
              max: score.max,
              min_file_id: await uploadSnapshot(score.min_blob),
              max_file_id: await uploadSnapshot(score.max_blob),
            }
          : null,
      },
    })
  }
}

// async function fix_jaw_local() {
//   switchToLocalServer()
//   for (;;) {
//     let json = await getJawVideoForAlternativeAnalysis({})
//     if (!json.video) {
//       break
//     }
//     let result = await analyzeVideo({
//       action_id: json.video.alternative_action_id as ActionId,
//       filename: json.video.filename,
//     })
//     console.log({
//       alternative_action_id: json.video.alternative_action_id,
//       action_sample_id: json.video.action_sample_id,
//       result,
//     })
//     await saveJawVideoAlternativeAnalysisResult({
//       body: {
//         action_sample_id: json.video.action_sample_id,
//         score_min_reversed: result.score_min,
//         score_max_reversed: result.score_max,
//       },
//     })
//   }
// }

// async function fix_jaw_remote() {
//   for (;;) {
//     switchToRemoteServer()
//     let json = await getJawVideoForAlternativeAnalysis({})
//     if (!json.video) {
//       break
//     }

//     switchToLocalServer()
//     let { score_min, score_max, score_min_reversed, score_max_reversed } =
//       await getAnalysisResult({
//         params: { action_sample_id: json.video.action_sample_id },
//       })
//     if (score_min_reversed && score_max_reversed) {
//       continue
//     }

//     switchToRemoteServer()
//     await saveJawVideoAlternativeAnalysisResult({
//       body: {
//         action_sample_id: json.video.action_sample_id,
//         score_min_reversed: score_min!,
//         score_max_reversed: score_max!,
//       },
//     })
//   }
// }

async function main(args: {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  drawingUtils: DrawingUtils
}) {
  // facial actions
  // let recorder_action_ids = [3, 4, 5, 6, 7, 2, 12]
  // tongue actions
  // let recorder_action_ids = [10]
  let recorder_action_ids = [8]

  // e.g. "MacIntel", "Win32", "Linux x86_64", "Linux armv81".
  let runner = navigator.platform

  // let different runner process different videos in parallel
  if (runner.includes('Mac')) {
    recorder_action_ids.reverse()
  }

  for (let recorder_action_id of recorder_action_ids) {
    await local_analysis({ recorder_action_id, ...args })
    if (isPaused()) return
  }
  // await fix_jaw_local()
  // await fix_jaw_remote()
}
