import { FaceLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision"
import { array, id, object, string } from "cast.ts"
let video = document.querySelector('#camVideo') as HTMLVideoElement
let actionVideo = document.querySelector('#actionVideo') as HTMLVideoElement
let startBtn = document.querySelector('#startBtn') as HTMLButtonElement
let stopBtn = document.querySelector('#stopBtn') as HTMLButtonElement
let statusMessage = document.querySelector('#statusMessage') as HTMLElement
let actionName = document.querySelector('#actionName') as HTMLElement
let samplerInput = document.querySelector('#samplerInput') as HTMLInputElement
let boxContainer = document.querySelector('.boxContainer') as HTMLElement
let message = document.querySelector('#message') as HTMLDivElement;
let canvas = document.getElementById("output_canvas") as HTMLCanvasElement;


let videoSelectBtn = document.querySelector('#videoSelectBtn') as HTMLButtonElement
let videoTitle = document.querySelector('.videoTitle') as HTMLElement
let actionDialog = document.querySelector('#actionDialog') as HTMLDialogElement
let videoDialog = document.querySelector('#videoDialog') as HTMLDialogElement
let replayBtn = document.querySelector('#replayBtn') as HTMLButtonElement
let selectBtn = document.querySelector('#selectBtn') as HTMLButtonElement
let closeBtn1 = document.querySelector('#closeBtn') as HTMLButtonElement
let closeBtn2 = document.querySelector('#closeBtn2') as HTMLButtonElement
let cardTemplate = document.querySelector('.card') as HTMLDivElement
let cardList = cardTemplate.parentElement!

cardTemplate.remove()

let curSession: number = -1;
let videoSession: number = -1;

async function loadActionList() {
  let response = await fetch('http://127.0.0.1:8100/actions');

  if (!response.ok) {
    throw new Error(`HTTP error ${response.status}`);
  }
  let json = await response.json();
  console.log("actionInfo", json)
  if (json.error) {
    alert(json.error)
    return
  }
  let { actions } = object({
    actions: array(object({
      id: id(),
      name: string(),
      desc: string(),
      video_file: string(),
    }))
  }).parse(json)

  for (let action of actions) {
    let node = cardTemplate.cloneNode(true) as HTMLDivElement
    node.querySelector('.action-title')!.textContent = action.name
    node.querySelector('.action-desc')!.textContent = action.desc

    let actBtn = node.querySelector('.actionBtn') as HTMLButtonElement
    videoSession = action.id

    actBtn.addEventListener('click', () => {
      console.log('actionVideoInfo[id]: ', action)
      videoDialog.showModal()
      videoSession = action.id
      videoTitle.innerHTML = action.name
      actionVideo.src = '/file/' + action.video_file
      actionVideo.play()
      console.log("video section: ", videoSession)


    })
    cardList.appendChild(node)
  }
}
function replay(): void {
  actionVideo.currentTime = 0;
  actionVideo.play();
}

loadActionList()

videoSelectBtn.addEventListener("click", () => {
  console.log('videoSelvideoSelectBtnectBtn is clicked.')
  actionDialog.showModal()
});

replayBtn.addEventListener("click", () => {
  replay();
})


selectBtn.addEventListener('click', async () => {
  curSession = videoSession
  const url = `http://127.0.0.1:8100/actionName?id=${curSession}`;
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    console.error('Error fetching data:', error);
    return;
  }

  if (!response.ok) {
    throw new Error(`HTTP error ${response.status}`);
  }

  let json: any; // Replace 'any' with the expected data type
  try {
    json = await response.json();
  } catch (error) {
    console.error('Error parsing JSON:', error);
    return;
  }

  console.log("actionInfo", json);
  actionName.innerHTML = json.actions.name

  if (json.error) {
    alert(json.error);
    return;
  }
  videoDialog.showModal();
  actionDialog.close();
  videoDialog.close();
});
closeBtn1.addEventListener("click", () => {
  actionDialog.close();
});
closeBtn2.addEventListener("click", () => {
  videoDialog.close();
});

let faceLandmarkerPromise = createFaceLandmarker();
let runningMode: "IMAGE" | "VIDEO" = "IMAGE";

let withinTheSquare: Boolean = true;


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
  })

  video.srcObject = stream;
  video.addEventListener("loadeddata", predictWebcam);

  let recorder = new MediaRecorder(stream, {
    mimeType: 'video/webm',
  })
  recorder.ondataavailable = event => {
    saveFile(event.data)
    video.srcObject = null
    for (let track of stream.getTracks()) {
      track.stop()
    }

    setUIState('stopped')
  }

  stopBtn.addEventListener('click', stop)
  recorder.start()

  setUIState('started')
  function stop() {
    recorder.stop()
  }
  function restart() {
    recorder.stop()
    recorder.start()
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

const context = canvas.getContext("2d")!;
if (!context) {
  console.error("Failed to get 2D context for the canvas.");
  throw new Error('canvas not supported')
}
const drawingUtils = new DrawingUtils(context);
async function predictWebcam() {
  let faceLandmarker = await faceLandmarkerPromise

  canvas.width = video.videoWidth
  canvas.height = video.videoHeight

  let videoRect = video.getBoundingClientRect();

  let canvasRect = canvas.getBoundingClientRect()
  // Now let's start detecting the stream.
  if (runningMode === "IMAGE") {
    runningMode = "VIDEO";
    await faceLandmarker.setOptions({ runningMode: runningMode });
  }
  let startTimeMs = performance.now();
  let results = faceLandmarker.detectForVideo(video, startTimeMs);

  context.font = "50px Arial";
  context.fillStyle = "red";

  //OuterBox
  // Calculate rectangle dimensions based on canvas size
  const rectWidthOuter = canvas.width / 2;
  const rectHeightOuter = canvas.height / 1.5;

  // Calculate rectangle position to center it
  const rectXOuter = (canvas.width - rectWidthOuter) / 2;
  const rectYOuter = (canvas.height - rectHeightOuter) / 2;

  context.strokeStyle = 'rgba(0, 255, 0, 0.9)'; // Set border color
  context.lineWidth = 8; // Set border width
  context.strokeRect(rectXOuter, rectYOuter, rectWidthOuter, rectHeightOuter);

  //InnerBox
  // Calculate rectangle dimensions based on canvas size
  const rectWidthInner = canvas.width / 6;
  const rectHeightInner = canvas.height / 4.5;

  // Calculate rectangle position to center it
  const rectXInner = (canvas.width - rectWidthInner) / 2;
  const rectYInner = (canvas.height - rectHeightInner) / 2;

  context.strokeStyle = 'rgba(255, 0, 0, 0.9)'; // Set border color
  context.lineWidth = 5; // Set border width
  context.strokeRect(rectXInner, rectYInner, rectWidthInner, rectHeightInner);

  // context.clearRect(0, 0, canvas.width, canvas.height)
  let top = Number.MAX_SAFE_INTEGER
  let right = Number.MAX_SAFE_INTEGER
  let bottom = Number.MIN_SAFE_INTEGER
  let left = Number.MIN_SAFE_INTEGER

  for (const landmarks of results.faceLandmarks) {
    for (let landmark of landmarks) {
      let yTop = landmark.y * canvas.height
      let yBottom = landmark.y * canvas.height
      let xRight = landmark.x * canvas.width
      let xLeft = landmark.x * canvas.width
      if (yTop < top) top = yTop
      if (yBottom > bottom) bottom = yBottom
      if (xRight < right) right = xRight
      if (xLeft > left) left = xLeft
    }
  }

  // Show the message after 1 second
  setTimeout(() => {
    message.classList.add('show');
  }, 1000);

  // Hide the message after 2 seconds (adjust as needed)
  setTimeout(() => {
    message.classList.remove('show');
  }, 3000);

  let messageText = ""

  if (bottom == Number.MAX_SAFE_INTEGER || right == Number.MAX_SAFE_INTEGER || left <= 0 || top <= 0) {
    withinTheSquare = false
    messageText = "User out of Camera"
    message.classList.add('show');
  } else if (right < rectXOuter && left > (rectXOuter + rectWidthOuter) && top < rectYOuter && bottom > (rectYOuter + rectHeightOuter)) {
    withinTheSquare = false
    messageText = "Please keep the face in the centre of the Green Rectangle."
    message.classList.add('show');
  } else if (right < rectXOuter || left > (rectXOuter + rectWidthOuter) || top < rectYOuter || bottom > (rectYOuter + rectHeightOuter)) {
    withinTheSquare = false
    messageText = "Please keep the face within the Green Rectangle."
    message.classList.add('show');
  } else if (!(right < rectXInner && left > (rectXInner + rectWidthInner)) || !(top < rectYInner && bottom > (rectYInner + rectHeightInner))) {
    withinTheSquare = false
    messageText = "Closer"
    message.classList.add('show');
  } else {
    withinTheSquare = true
    messageText = "";
    message.classList.remove('show');
  }

  console.log("within the square: ", withinTheSquare)
  message.textContent = messageText;

  // context.fillStyle = 'red'
  // context.fillRect(0, top, 100, 100)
  // // faceBoxTop.style.top = top * (canvasRect.height / canvas.height) + 'px'
  // context.fillStyle = 'yellow'
  // context.fillRect(right, 0, 100, 100)
  // context.fillStyle = 'blue'
  // context.fillRect(left, 0, -100, 100)
  // context.fillStyle = 'green'
  // context.fillRect(0, bottom, 100, -100)

  boxContainer.style.height = videoRect.height + 'px'
  boxContainer.style.width = videoRect.width + 'px'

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
    //   drawingUtils.drawConnectors(
    //     landmarks,
    //     FaceLandmarker.FACE_LANDMARKS_LIPS,
    //     { color: "#E0E0E0" }
    //   );
    //   drawingUtils.drawConnectors(
    //     landmarks,
    //     FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
    //     { color: "#FF3030" }
    //   );
    //   drawingUtils.drawConnectors(
    //     landmarks,
    //     FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
    //     { color: "#30FF30" }
    //   );
    // }
  }
  window.requestAnimationFrame(predictWebcam);
}

