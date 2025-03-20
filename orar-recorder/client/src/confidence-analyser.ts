import {
  getVideoForConfidenceAnalysis,
  saveConfidenceAnalysisResult,
} from './api/action'
import { detectFaceLandmarks, drawFaceLandmarks } from './face-landmarker'
import {
  getFaceLandmarker,
  getJawLandmarker,
  getTongueLandmarker,
} from './singleton'
import { createFaceLandmarksCanvas } from './canvas'
import { config as tongue_config } from './tongue-landmarker'
import { config as jaw_config } from './jaw-landmarker'
import { showError } from './alert'
import { detectBoxLandmarks, drawBoxLandmarks } from './box-model'
import { captureVideoFrame, uploadSnapshot } from './video'
import { average, median } from '@beenotung/tslib/array'
import { MINUTE } from '@beenotung/tslib/time'

let isActivated =
  location.origin.includes('localhost') &&
  location.search.includes('mode=confidence-analyser')

let tongue_box_model_name = 'tongue-box-model-v1.12-100'
let jaw_box_model_name = 'jaw-box-model-v1.9-80'

let jaw_action_names = [
  'Face at rest',
  'Open jaw wide',
  // 'Jaw left',
  // 'Jaw right',
  // 'Jaw open n close',
  // 'Jaw sideway movement',
  // 'Jaw rotary movement',
]
let tongue_action_names = [
  'Tongue Up',
  'Tongue Down',
  'Tongue Left',
  'Tongue Right',
  // 'Tongue sideways  movement',
  // 'Tongue Up n down',
  // 'Tongue rotary movement',
]
let action_names = [...jaw_action_names, ...tongue_action_names]

async function main() {
  jaw_config.confidence_threshold = Number.NEGATIVE_INFINITY
  tongue_config.confidence_threshold = Number.NEGATIVE_INFINITY

  let drawingContext = createFaceLandmarksCanvas()
  let { canvas, context, drawingUtils } = drawingContext
  document.body.appendChild(canvas)
  canvas.style.position = 'fixed'
  canvas.style.pointerEvents = 'none'

  let faceLandmarker = await getFaceLandmarker({ runningMode: 'VIDEO' })
  let jawLandmarker = await getJawLandmarker()
  let tongueLandmarker = await getTongueLandmarker()

  let startTime = Date.now()
  for (let action_name of action_names) {
    let loadModel = () => {
      if (jaw_action_names.includes(action_name)) {
        return {
          model_name: jaw_box_model_name,
          config: jaw_config,
          box_model: jawLandmarker,
        }
      }
      if (tongue_action_names.includes(action_name)) {
        return {
          model_name: tongue_box_model_name,
          config: tongue_config,
          box_model: tongueLandmarker,
        }
      }
      throw new Error(`Unknown action name: ${action_name}`)
    }
    let { model_name, config, box_model } = loadModel()
    for (;;) {
      // refresh to release memory
      let time_passed = Date.now() - startTime
      if (time_passed > 5 * MINUTE) {
        location.reload()
        return
      }
      let json = await getVideoForConfidenceAnalysis({
        query: {
          action_name,
          model: model_name,
        },
      })
      console.log('video for confidence analysis:', json)
      if (!json.video) {
        break
      }
      let { action_sample_id, filename } = json.video
      let video = document.createElement('video')
      video.style.maxWidth = 'calc(100dvw - 1rem)'
      video.style.maxHeight = 'calc(100dvh - 2rem)'
      video.muted = true
      video.playsInline = true
      video.controls = true
      document.body.prepend(video)

      let text = document.createElement('div')
      text.textContent = `Loading video: ${filename}`
      document.body.prepend(text)

      /* warm up model */
      let framesDrawn = 0
      let lastDrawnTime = 0
      canvas.hidden = false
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

        let boxResult = await detectBoxLandmarks(
          config,
          box_model,
          faceLandmarkResult,
          video,
          { width: video.videoWidth, height: video.videoHeight },
        )

        let rect = video.getBoundingClientRect()
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        canvas.style.left = `${rect.left}px`
        canvas.style.top = `${rect.top}px`
        canvas.style.width = `${rect.width}px`
        canvas.style.height = `${rect.height}px`

        drawFaceLandmarks(faceLandmarkResult, drawingUtils)
        drawBoxLandmarks(boxResult, drawingContext)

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
        text.textContent = `Loading video: ${filename}: ${i}/${n} (${percentage}%)`
      }, 33)
      await new Promise(resolve => {
        video.onended = resolve
        video.src = filename
        video.playbackRate = 16
        video.currentTime = 0
        video.play()
      })

      /* ensure the models are warmed up */
      await new Promise<void>(resolve => {
        video.currentTime = 0
        video.play()
        function check() {
          if (framesDrawn == 0) {
            return requestAnimationFrame(check)
          }
          context.clearRect(0, 0, canvas.width, canvas.width)
          canvas.hidden = true
          resolve()
        }
        check()
      })
      cancelAnimationFrame(drawTimer)
      console.log('models warmed up', { framesDrawn })

      /* rewind to the beginning */
      console.log('video ready:', { duration: video.duration })
      await new Promise(resolve => {
        video.onseeked = resolve
        video.playbackRate = 1
        video.currentTime = 0
        video.play()
      })
      clearInterval(timer)

      /* analyze video */
      let no_crop_region_frames = 0
      let no_keypoint_frames = 0
      let frames: {
        timestamp: number
        confidence: number
      }[] = []

      timer = setInterval(() => {
        let i = f2(video.currentTime)
        let n = f2(video.duration)
        let percentage = f2((video.currentTime / video.duration) * 100)
        text.textContent = `Analyzing video: ${filename}: ${i}/${n} (${percentage}%) ${frames.length} frames`
      }, 500)
      let last_timestamp = 0
      for (
        ;
        video.currentTime < video.duration;
        await new Promise(resolve => requestAnimationFrame(resolve))
      ) {
        if (video.currentTime <= last_timestamp) {
          continue
        }
        last_timestamp = video.currentTime
        let frameTime = video.currentTime
        let faceLandmarkResult = detectFaceLandmarks(faceLandmarker, video)
        if (faceLandmarkResult.faceLandmarks.length == 0) {
          no_crop_region_frames++
          continue
        }
        let boxResult = await detectBoxLandmarks(
          config,
          box_model,
          faceLandmarkResult,
          video,
          { width: video.videoWidth, height: video.videoHeight },
        )
        if (!boxResult.box) {
          no_keypoint_frames++
          continue
        }
        frames.push({
          timestamp: frameTime,
          confidence: boxResult.box.confidence,
        })
      }
      clearInterval(timer)

      text.textContent = `Confidence analysis done, sampled ${frames.length} frames, saving results...`

      if (frames.length == 0) {
        await saveConfidenceAnalysisResult({
          body: {
            action_sample_id,
            model: model_name,
            confidence: null,
          },
        })
      } else {
        frames.sort((a, b) => a.confidence - b.confidence)
        let min_frame = frames[0]
        let max_frame = frames[frames.length - 1]
        let avg_confidence = average(frames.map(f => f.confidence))
        let median_confidence = median(frames.map(f => f.confidence))!
        let avg_timestamp = frames
          .map(frame => ({
            frame,
            diff: Math.abs(frame.confidence - avg_confidence),
          }))
          .sort((a, b) => a.diff - b.diff)[0].frame.timestamp
        let median_timestamp = frames
          .map(frame => ({
            frame,
            diff: Math.abs(frame.confidence - median_confidence),
          }))
          .sort((a, b) => a.diff - b.diff)[0].frame.timestamp

        await saveConfidenceAnalysisResult({
          body: {
            action_sample_id,
            model: model_name,
            confidence: {
              min: min_frame.confidence,
              max: max_frame.confidence,
              avg: avg_confidence,
              median: median_confidence,
              min_file_id: await to_file(min_frame.timestamp),
              max_file_id: await to_file(max_frame.timestamp),
              avg_file_id: await to_file(avg_timestamp),
              median_file_id: await to_file(median_timestamp),
              no_crop_region_frames,
              no_keypoint_frames,
              recognized_frames: frames.length,
            },
          },
        })
      }

      async function to_file(timestamp: number) {
        let blob = await captureVideoFrame({
          video,
          canvas,
          context,
          timestamp,
        })
        let file_id = await uploadSnapshot(blob)
        return file_id
      }

      video.remove()
      text.remove()
    }
  }
}

function f2(x: number): string {
  return x.toFixed(2)
}

if (isActivated) {
  main().catch(error => {
    console.error(error)
    showError({
      title: 'Failed to analyse confidence',
      message: String(error),
    })
  })
}
