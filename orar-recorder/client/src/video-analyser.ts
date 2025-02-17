import { ActionId, calcActionScore, OpenMouth } from './action-analyser'
import {
  getAnalysisResult,
  getJawVideoForAlternativeAnalysis,
  getVideoForAnalysis,
  saveAnalysisResult,
} from './api/action'
import { checkAdminPassword } from './api/auth'
import { uploadFiles } from './api/upload-files'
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

  let text = document.createElement('div')
  text.textContent = 'Loading video: ' + args.filename
  document.body.prepend(text)

  let src = `/videos/${args.filename}`
  console.log('preload video, src:', src)

  let res = await fetch(src)
  let blob = await res.blob()
  let url = URL.createObjectURL(blob)
  video.src = url

  console.log('load video, url:', url)
  let p = new Promise(resolve => (video.onloadedmetadata = resolve))
  video.play()
  await p
  console.log('video ready, duration:', video.duration)

  let score_min = Infinity
  let score_max = -Infinity
  let score_min_time = NaN
  let score_max_time = NaN
  let score_min_blob = null
  let score_max_blob = null
  let version

  for (; video.currentTime < video.duration; ) {
    let frameTime = video.currentTime
    let faceLandmarkResult = detectFaceLandmarks(faceLandmarker, video)
    if (faceLandmarkResult.faceLandmarks.length != 0) {
      let scoreResult = calcActionScore({
        action_id: args.action_id,
        faceLandmarkResult,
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

  console.log('video analysis done')

  let score = null

  if (version) {
    console.log('capture video frame, score_min_time:', score_min_time)
    score_min_blob = await captureVideoFrame(video, score_min_time)
    console.log('capture video frame, score_max_time:', score_max_time)
    score_max_blob = await captureVideoFrame(video, score_max_time)
    console.log('capture video frame done')
    score = {
      version,
      min: score_min,
      max: score_max,
      min_blob: score_min_blob,
      max_blob: score_max_blob,
    }
  }

  URL.revokeObjectURL(url)
  video.remove()
  text.remove()

  return score
}

async function captureVideoFrame(video: HTMLVideoElement, timestamp: number) {
  let canvas = document.createElement('canvas')
  let context = canvas.getContext('2d')
  if (!context) {
    throw new Error('2d context is not supported')
  }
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
    video.currentTime = timestamp
  })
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
    let score = await analyzeVideo({
      action_id: json.video.action_id as ActionId,
      filename: json.video.filename,
    })
    console.log({
      recorder_action_id: input.recorder_action_id,
      action_sample_id: json.video.action_sample_id,
      score,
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

async function upload_to_remote(input: { recorder_action_id: number }) {
  await check_admin_password_for_sync()
  for (;;) {
    switchToRemoteServer()
    let { video } = await getVideoForAnalysis({
      query: { recorder_action_id: input.recorder_action_id },
    })
    console.log('remote video:', video)
    if (!video) break

    switchToLocalServer()
    let { scores } = await getAnalysisResult({
      params: { action_sample_id: video.action_sample_id },
    })
    console.log('local scores:', scores)

    switchToRemoteServer()
    if (scores.length == 0) {
      await saveAnalysisResult({
        body: {
          action_sample_id: video.action_sample_id,
          score: null,
        },
      })
    }

    async function uploadFile(filename: string) {
      console.log('uploading file, filename:', filename)
      let url = `/uploads/sample/${filename}`
      let res = await fetch(url)
      let blob = await res.blob()
      let file = new File([blob], filename, { type: 'image/jpeg' })
      let files = await uploadFiles('sample', [file])
      console.log('uploaded file, files:', files)
      return files.files[0].id
    }

    for (let score of scores) {
      console.log('saving score:', score)
      await saveAnalysisResult({
        body: {
          action_sample_id: video.action_sample_id,
          score: {
            version: score.version,
            max: score.max,
            min: score.min,
            max_file_id: await uploadFile(score.max_filename),
            min_file_id: await uploadFile(score.min_filename),
          },
        },
      })
      console.log('saved score:', score)
    }
  }
}

// async function upload_to_remote(input: {
//   recorder_action_id: number
//   version: string
// }) {
//   await check_admin_password_for_sync()

//   for (;;) {
//     switchToRemoteServer()
//     let json = await getVideoForAnalysis({
//       query: { recorder_action_id: input.recorder_action_id },
//     })
//     if (!json.video) {
//       break
//     }

//     switchToLocalServer()
//     let { score } = await getAnalysisResult({
//       params: { action_sample_id: json.video.action_sample_id },
//       query: { version: input.version },
//     })

//     switchToRemoteServer()
//     await saveAnalysisResult({
//       body: {
//         action_sample_id: json.video.action_sample_id,
//         score,
//       },
//     })
//   }
//   switchToLocalServer()
// }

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

async function main() {
  // let recorder_action_ids = [3, 4, 5, 6, 7, 2, 12]
  let recorder_action_ids = [3]
  for (let recorder_action_id of recorder_action_ids) {
    console.debug({ recorder_action_id })
    await local_analysis({ recorder_action_id })
    await upload_to_remote({ recorder_action_id })
  }
  // await fix_jaw_local()
  // await fix_jaw_remote()
}

if (
  location.origin.includes('localhost') &&
  location.search.includes('mode=video-analyser')
) {
  main()
}
