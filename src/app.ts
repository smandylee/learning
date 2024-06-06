import { FaceLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision"
let video = document.querySelector('#camVideo') as HTMLVideoElement
let startBtn = document.querySelector('#startBtn') as HTMLButtonElement
let stopBtn = document.querySelector('#stopBtn') as HTMLButtonElement
let statusMessage = document.querySelector('#statusMessage') as HTMLElement
let samplerInput = document.querySelector('#samplerInput') as HTMLInputElement
let outerBox = document.querySelector('.box-outer') as HTMLElement
let innerBox = document.querySelector('.box-inner') as HTMLElement
let boxContainer = document.querySelector('.boxContainer') as HTMLElement
let faceBox = document.querySelector('#faceBox') as HTMLElement


let canvas = document.getElementById(
  "output_canvas"
) as HTMLCanvasElement;


function calcCanvasSize() {
  let rect = boxContainer.getBoundingClientRect()
  canvas.style.width
}
calcCanvasSize()
window.addEventListener('resize', calcCanvasSize)

let faceLandmarkerPromise = createFaceLandmarker();
let runningMode: "IMAGE" | "VIDEO" = "IMAGE";
// let webcamRunning: Boolean = false;
// const videoWidth = 480;

async function createFaceLandmarker() {
  console.log("createFaceLandmarker() run successfully")
  const filesetResolver = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
  );
  return await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: "GPU"
    },
    outputFaceBlendshapes: true,
    runningMode,
    numFaces: 1
  });
}

samplerInput.addEventListener('change', () => {
  startBtn.disabled = !samplerInput.value
})
startBtn.addEventListener('click', start)

function setUIState(mode: 'started' | 'stopped') {
  startBtn.disabled = mode == 'started'
  stopBtn.disabled = mode == 'stopped'
}

async function start() {
  let stream = await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: true,
  }).then((stm) => {
    video.srcObject = stm;
    video.addEventListener("loadeddata", predictWebcam);
  });


  let infoBoxContainer = boxContainer.getBoundingClientRect()
  let infoOuterBox = outerBox.getBoundingClientRect()
  let infoInnerBox = innerBox.getBoundingClientRect()

  // console.log("BoxContainer: ", infoBoxContainer)
  // console.log("BoxContainer.leftMost: ", infoBoxContainer.left)
  // console.log("BoxContainer.rightMost: ", infoBoxContainer.right)
  // console.log("BoxContainer.topMost: ", infoBoxContainer.top)
  // console.log("BoxContainer.bottomMost: ", infoBoxContainer.bottom)
  // console.log("OuterBox: ", infoOuterBox)
  // console.log("OuterBox.leftMost: ", infoOuterBox.left)
  // console.log("OuterBox.rightMost: ", infoOuterBox.right)
  // console.log("OuterBox.topMost: ", infoOuterBox.top)
  // console.log("OuterBox.bottomMost: ", infoOuterBox.bottom)
  // console.log("InnerBox: ", infoInnerBox)
  // console.log("InnerBox.leftMost: ", infoInnerBox.left)
  // console.log("InnerBox.rightMost: ", infoInnerBox.right)
  // console.log("InnerBox.topMost: ", infoInnerBox.top)
  // console.log("InnerBox.bottomMost: ", infoInnerBox.bottom)

  // let recorder = new MediaRecorder(stream, {
  //   mimeType: 'video/webm',
  // })
  // recorder.ondataavailable = event => {
  //   saveFile(event.data)
  //   video.srcObject = null
  //   for (let track of stream.getTracks()) {
  //     track.stop()
  //   }
  //   setUIState('stopped')
  // }

  stopBtn.addEventListener('click', stop)
  // recorder.start()

  setUIState('started')
  function stop() {
    // recorder.stop()
  }
}

async function saveFile(blob: Blob) {
  statusMessage.textContent = 'uploading video...'
  // e.g. "video/webm;codecs=vp8,opus"
  console.log('save video type:', blob.type)
  let ext = blob.type.split(';')[0].split('/')[1]
  let filename = 'record.' + ext
  let file = new File([blob], filename, {
    type: blob.type,
    lastModified: Date.now(),
  })
  let formData = new FormData()
  formData.set('file', file)
  formData.set('sampler', samplerInput.value)
  let resP = fetch('/file', {
    method: 'POST',
    body: formData,
  })
  resP.catch(() => {
    statusMessage.textContent = 'Network Error'
  })
  let res = await resP
  let jsonP = res.json()
  jsonP.catch(() => {
    statusMessage.textContent = res.statusText
  })
  let json = await jsonP
  if (json.error) {
    statusMessage.textContent = json.error
    return
  }
  statusMessage.textContent = 'uploaded video.'
}

// // Check if webcam access is supported.
// function hasGetUserMedia() {
//   return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
// }

const context = canvas.getContext("2d")!;
if (!context) {
  console.error("Failed to get 2D context for the canvas.");
  throw new Error('canvas not supported')
}
const drawingUtils = new DrawingUtils(context);
async function predictWebcam() {
  let faceLandmarker = await faceLandmarkerPromise
  // console.log("predicting")
  // const videoWidth = video.videoWidth
  // const radio = video.videoHeight / video.videoWidth;
  // video.style.width = videoWidth + "px";
  // video.style.height = videoWidth * radio + "px";
  // canvas.style.width = videoWidth + "px";
  // canvas.style.height = videoWidth * radio + "px";
  // canvas.width = video.videoWidth;
  // canvas.height = video.videoHeight;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight
  let canvasRect =
    canvas.getBoundingClientRect()
  // Now let's start detecting the stream.
  if (runningMode === "IMAGE") {
    runningMode = "VIDEO";
    await faceLandmarker.setOptions({ runningMode: runningMode });
  }
  let startTimeMs = performance.now();
  let results = faceLandmarker.detectForVideo(video, startTimeMs);
  // if (!results.faceLandmarks) return
  // console.log(results)
  context.font = "50px Arial";
  context.fillStyle = "red";
  // context.clearRect(0, 0, canvas.width, canvas.height)
  let top = Number.MAX_SAFE_INTEGER
  for (const landmarks of results.faceLandmarks) {
    for (let landmark of landmarks) {
      let y = landmark.y * canvas.height
      if (y < top) top = y
      // console.log(results)
      // return
    }
  }
  // console.log({ top })
  context.fillStyle = 'red'
  context.fillRect(0, top, 100, 100)
  faceBox.style.top = top * (canvasRect.height / canvas.height) + 'px'
  for (const landmarks of results.faceLandmarks) {
    // break
    // drawingUtils.drawConnectors(
    //   landmarks,
    //   FaceLandmarker.FACE_LANDMARKS_TESSELATION,
    //   { color: "#C0C0C070", lineWidth: 1 }
    // );
    // drawingUtils.drawConnectors(
    //   landmarks,
    //   FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,
    //   { color: "#FF3030" }
    // );
    // drawingUtils.drawConnectors(
    //   landmarks,
    //   FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW,
    //   { color: "#FF3030" }
    // );
    // drawingUtils.drawConnectors(
    //   landmarks,
    //   FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,
    //   { color: "#30FF30" }
    // );
    // drawingUtils.drawConnectors(
    //   landmarks,
    //   FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW,
    //   { color: "#30FF30" }
    // );
    drawingUtils.drawConnectors(
      landmarks,
      FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
      { color: "#E0E0E0" }
    );
    // drawingUtils.drawConnectors(
    //   landmarks,
    //   FaceLandmarker.FACE_LANDMARKS_LIPS,
    //   { color: "#E0E0E0" }
    // );
    // drawingUtils.drawConnectors(
    //   landmarks,
    //   FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
    //   { color: "#FF3030" }
    // );
    // drawingUtils.drawConnectors(
    //   landmarks,
    //   FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
    //   { color: "#30FF30" }
    // );
  }

  window.requestAnimationFrame(predictWebcam);
}

