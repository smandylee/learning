import { ActionId, calcActionScore, OpenMouth } from './action-analyser'
import {
  getAnalysisResult,
  getVideoForAnalysis,
  saveAnalysisResult,
} from './api/action'
import { checkAdminPassword } from './api/auth'
import { switchToLocalServer, switchToRemoteServer } from './api/utils'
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

let checking_recorder_action_id = 5 + 2

async function local_analysis() {
  for (;;) {
    let json = await getVideoForAnalysis({
      query: { recorder_action_id: checking_recorder_action_id },
    })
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

async function upload_to_remote() {
  let admin_password = new URLSearchParams(location.search).get('admin')
  if (!admin_password) {
    throw new Error('missing admin password')
  }
  switchToRemoteServer()
  await checkAdminPassword({ body: { password: admin_password } })

  for (;;) {
    switchToRemoteServer()
    let json = await getVideoForAnalysis({
      query: { recorder_action_id: checking_recorder_action_id },
    })
    if (!json.video) {
      break
    }

    switchToLocalServer()
    let { score_min, score_max } = await getAnalysisResult({
      params: { action_sample_id: json.video.action_sample_id },
    })

    switchToRemoteServer()
    await saveAnalysisResult({
      body: {
        action_sample_id: json.video.action_sample_id,
        score_min,
        score_max,
      },
    })
  }
  switchToLocalServer()
}

async function main() {
  await local_analysis()
  await upload_to_remote()
}

if (location.origin.includes('localhost')) {
  main()
}
