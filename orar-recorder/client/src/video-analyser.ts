import { ActionId, calcActionScore, OpenMouth } from './action-analyser'
import { getVideoForAnalysis, saveAnalysisResult } from './api/action'
import { createFaceLandmarker, detectionFaceLandmarks } from './face-landmarker'

let faceLandmarkerPromise = createFaceLandmarker()

async function analyzeVideo(args: { action_id: ActionId; filename: string }) {
  let faceLandmarker = await faceLandmarkerPromise

  let video = document.createElement('video')
  video.muted = true
  video.playsInline = true

  document.body.prepend(video)
  video.src = `/videos/${args.filename}`

  let loadVideoPromise = new Promise(resolve => {
    video.onloadedmetadata = () => {
      resolve(video)
    }
  })
  video.play()
  await loadVideoPromise

  let score_min = Infinity
  let score_max = -Infinity

  for (; video.currentTime < video.duration; ) {
    let faceLandmarkResult = await detectionFaceLandmarks(faceLandmarker, video)
    if (faceLandmarkResult.faceLandmarks.length != 0) {
      let scoreResult = calcActionScore({
        action_id: args.action_id,
        faceLandmarkResult,
      })
      let score = scoreResult.score
      score_min = Math.min(score_min, score)
      score_max = Math.max(score_max, score)
    }
    await new Promise(resolve => requestAnimationFrame(resolve))
  }

  video.remove()

  return { score_min, score_max }
}

async function main() {
  for (;;) {
    let json = await getVideoForAnalysis({})
    if (!json.video) {
      break
    }
    let { score_min, score_max } = await analyzeVideo({
      action_id: json.video.action_id as ActionId,
      filename: json.video.filename,
    })
    await saveAnalysisResult({
      body: {
        action_sample_id: json.video.action_sample_id,
        score_min,
        score_max,
      },
    })
  }
}

main()
