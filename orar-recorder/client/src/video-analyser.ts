import { ActionId, calcActionScore, OpenMouth } from './action-analyser'
import {
  getAnalysisResult,
  getJawVideoForAlternativeAnalysis,
  getVideoForAnalysis,
  saveAnalysisResult,
  saveJawVideoAlternativeAnalysisResult,
} from './api/action'
import { checkAdminPassword } from './api/auth'
import { switchToLocalServer, switchToRemoteServer } from './api/utils'
import { createFaceLandmarker, detectFaceLandmarks } from './face-landmarker'
import { check_admin_password_for_sync } from './utils'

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
    let faceLandmarkResult = await detectFaceLandmarks(faceLandmarker, video)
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

// let checking_recorder_action_id = 3

async function local_analysis(input: { recorder_action_id: number }) {
  for (;;) {
    let json = await getVideoForAnalysis({
      query: { recorder_action_id: input.recorder_action_id },
    })
    if (!json.video) {
      break
    }
    let { score_min, score_max } = await analyzeVideo({
      action_id: json.video.action_id as ActionId,
      filename: json.video.filename,
    })
    console.log({
      recorder_action_id: input.recorder_action_id,
      action_sample_id: json.video.action_sample_id,
      score_min,
      score_max,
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

async function upload_to_remote(input: { recorder_action_id: number }) {
  await check_admin_password_for_sync()

  for (;;) {
    switchToRemoteServer()
    let json = await getVideoForAnalysis({
      query: { recorder_action_id: input.recorder_action_id },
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

async function fix_jaw_local() {
  switchToLocalServer()
  for (;;) {
    let json = await getJawVideoForAlternativeAnalysis({})
    if (!json.video) {
      break
    }
    let { score_min, score_max } = await analyzeVideo({
      action_id: json.video.alternative_action_id as ActionId,
      filename: json.video.filename,
    })
    console.log({
      alternative_action_id: json.video.alternative_action_id,
      action_sample_id: json.video.action_sample_id,
      score_min,
      score_max,
    })
    await saveJawVideoAlternativeAnalysisResult({
      body: {
        action_sample_id: json.video.action_sample_id,
        score_min_reversed: score_min,
        score_max_reversed: score_max,
      },
    })
  }
}

async function fix_jaw_remote() {
  for (;;) {
    switchToRemoteServer()
    let json = await getJawVideoForAlternativeAnalysis({})
    if (!json.video) {
      break
    }

    switchToLocalServer()
    let { score_min, score_max, score_min_reversed, score_max_reversed } =
      await getAnalysisResult({
        params: { action_sample_id: json.video.action_sample_id },
      })
    if (score_min_reversed && score_max_reversed) {
      continue
    }

    switchToRemoteServer()
    await saveJawVideoAlternativeAnalysisResult({
      body: {
        action_sample_id: json.video.action_sample_id,
        score_min_reversed: score_min!,
        score_max_reversed: score_max!,
      },
    })
  }
}

async function main() {
  let recorder_action_ids = [3, 4, 5, 6, 7, 2, 12]
  // let recorder_action_ids = [3]
  for (let recorder_action_id of recorder_action_ids) {
    console.debug({ recorder_action_id })
    await local_analysis({ recorder_action_id })
    await upload_to_remote({ recorder_action_id })
  }
  await fix_jaw_local()
  await fix_jaw_remote()
}

if (location.origin.includes('localhost')) {
  main()
}
