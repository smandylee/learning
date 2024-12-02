import { ActionId, calcActionScore, OpenMouth } from './action-analyser'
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

  let minScore = Infinity
  let maxScore = -Infinity

  for (; video.currentTime < video.duration; ) {
    let faceLandmarkResult = await detectionFaceLandmarks(faceLandmarker, video)
    if (faceLandmarkResult.faceLandmarks.length != 0) {
      let scoreResult = calcActionScore({
        action_id: args.action_id,
        faceLandmarkResult,
      })
      let score = scoreResult.score
      minScore = Math.min(minScore, score)
      maxScore = Math.max(maxScore, score)
    }
    await new Promise(resolve => requestAnimationFrame(resolve))
  }

  video.remove()

  return { minScore, maxScore }
}

async function main() {
  console.log(`wget https://orar.feelingss.ai/uploads/sample/${args.filename}`)
  await analyzeVideo({
    action_id: OpenMouth,
    filename: 'e42fd127-e812-44b8-926c-26e8b47024ef.mp4',
  })
}

main()
