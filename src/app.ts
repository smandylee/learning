import { FaceLandmarker, FilesetResolver, DrawingUtils } from '@mediapipe/tasks-vision';
import { array, id, object, Parser, string } from 'cast.ts';
import Swal from 'sweetalert2-unrestricted';

let video = querySelector('#camVideo') as HTMLVideoElement;
let actionVideo = querySelector('#actionVideo') as HTMLVideoElement;
let startBtn = querySelector('#startBtn') as HTMLButtonElement;
let stopBtn = querySelector('#stopBtn') as HTMLButtonElement;
let statusMessage = querySelector('#statusMessage') as HTMLElement;
let actionName = querySelector('#actionName') as HTMLElement;
let samplerInput = querySelector('#samplerInput') as HTMLInputElement;
let boxContainer = querySelector('.boxContainer') as HTMLElement;
let message = querySelector('#message') as HTMLDivElement;
let canvas = querySelector('#output_canvas') as HTMLCanvasElement;

let countDown = querySelector('.countDown') as HTMLElement;
let recorderMessage = querySelector('.recorderMessage') as HTMLElement;

let videoSelectBtn = querySelector('#videoSelectBtn') as HTMLButtonElement;
let videoTitle = querySelector('.videoTitle') as HTMLElement;
let actionDialog = querySelector('#actionDialog') as HTMLDialogElement;
let videoDialog = querySelector('#videoDialog') as HTMLDialogElement;
let replayBtn = querySelector('#replayBtn') as HTMLButtonElement;
let selectBtn = querySelector('#selectBtn') as HTMLButtonElement;
let closeBtn1 = querySelector('#closeBtn') as HTMLButtonElement;
let closeBtn2 = querySelector('#closeBtn2') as HTMLButtonElement;
let cardTemplate = querySelector('.card') as HTMLDivElement;
let cardList = cardTemplate.parentElement!;

cardTemplate.remove();

let curSession: number = -1;
let videoSession: number = -1;

async function loadActionList() {
  cardList.innerHTML = '';
  let response = await fetch('http://127.0.0.1:8100/actions');

  if (!response.ok) {
    throw new Error(`HTTP error ${response.status}`);
  }
  let json = await response.json();
  console.log('actionInfo', json);
  if (json.error) {
    alert(json.error);
    return;
  }
  let json2;
  let finished;

  if (samplerInput.value != '') {
    let response2 = await fetch(`http://127.0.0.1:8100/action_status?sampler=${samplerInput.value}`);

    if (!response2.ok) {
      throw new Error(`HTTP error ${response2.status}`);
    }
    json2 = await response2.json();
    console.log('statusInfo', json2);
    if (json.error2) {
      alert(json.error2);
      return;
    }

    finished = json2.action_status;
    console.log('finished: ', finished);
  }

  let { actions } = object({
    actions: array(
      object({
        id: id(),
        name: string(),
        desc: string(),
        video_file: string(),
      })
    ),
  }).parse(json);

  for (let action of actions) {
    let node = cardTemplate.cloneNode(true) as HTMLDivElement;
    node.querySelector('.action-title')!.textContent = action.name;
    node.querySelector('.action-desc')!.textContent = action.desc;

    let actBtn = node.querySelector('.actionBtn') as HTMLButtonElement;
    videoSession = action.id;

    let exists;
    if (finished) {
      exists = finished.find(item => item.action_id === action.id);
    }

    if (exists) {
      node.querySelector('.statusM')!.textContent = '(Finished)';
      node.querySelector('.statusM')!.style.border = '2px solid green';
      node.querySelector('.statusM')!.style.padding = '2px';
    } else if (samplerInput.value != '') {
      node.querySelector('.statusM')!.textContent = '(Not Finished)';

      node.querySelector('.statusM')!.style.border = '2px solid red';
      node.querySelector('.statusM')!.style.padding = '2px';
    }

    actBtn.addEventListener('click', () => {
      console.log('actionVideoInfo[id]: ', action);
      // videoDialog.showModal();
      videoDialog.open = true;
      actionDialog.open = false;
      videoSession = action.id;
      videoTitle.innerHTML = action.name;
      actionVideo.src = '/file/' + action.video_file;
      actionVideo.play();
      console.log('video section: ', videoSession);
    });
    cardList.appendChild(node);
  }
}
function replay(): void {
  actionVideo.currentTime = 0;
  actionVideo.play();
}

actionVideo.addEventListener('ended', () => {
  selectBtn.disabled = false;
});

videoSelectBtn.addEventListener('click', () => {
  console.log('videoSelvideoSelectBtnectBtn is clicked.');
  loadActionList();

  // actionDialog.showModal();
  actionDialog.open = true;
});

replayBtn.addEventListener('click', () => {
  replay();
});

selectBtn.addEventListener('click', async () => {
  curSession = videoSession;

  await call_api(
    `/action_name?id=${curSession}`,
    object({
      actionName: object({
        name: string(),
      }),
    }),
    json => {
      console.log('actionInfo', json);

      if (samplerInput.value != '') {
        setUIState('stopped');
      }
      recorderMessage.innerHTML = 'Please click start.';
      actionName.innerHTML = json.actionName.name;
      videoDialog.open = true;
      actionDialog.open = false;
      videoDialog.open = false;
    }
  );
  selectBtn.disabled = true;
});
closeBtn1.addEventListener('click', () => {
  // actionDialog.close();
  actionDialog.open = false;
});
closeBtn2.addEventListener('click', () => {
  actionDialog.open = true;
  // videoDialog.close();
  videoDialog.open = false;
  selectBtn.disabled = true;
});

let faceLandmarkerPromise = createFaceLandmarker();
let runningMode: 'IMAGE' | 'VIDEO' = 'IMAGE';

let withinTheSquare: Boolean = true;

async function createFaceLandmarker() {
  console.log('createFaceLandmarker() run successfully');
  const filesetResolver = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm');
  return await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: 'GPU',
    },
    outputFaceBlendshapes: true,
    runningMode,
    numFaces: 1,
  });
}

samplerInput.addEventListener('change', () => {
  if (curSession == -1) {
    recorderMessage.innerHTML = 'Please choose a action to start.';
    return;
  }
  startBtn.disabled = !samplerInput.value;
});

startBtn.addEventListener('click', start);

function setUIState(mode: 'started' | 'stopped') {
  startBtn.disabled = mode == 'started';
  stopBtn.disabled = mode == 'stopped';
}

let recorder: any;

let startTime: number;

function countTimeDiff(): number {
  let timeDiff = Date.now() - startTime;
  return parseInt(String(timeDiff / 1000));
}

async function start() {
  startTime = Date.now();

  let stream = await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: true,
  });

  video.srcObject = stream;
  video.addEventListener('loadeddata', predictWebcam);

  recorder = new MediaRecorder(stream, {
    mimeType: 'video/webm',
  });

  recorder.ondataavailable = event => {
    if (!withinTheSquare) return;

    saveFile(event.data);
    video.srcObject = null;
    for (let track of stream.getTracks()) {
      track.stop();
    }

    setUIState('stopped');
  };

  stopBtn.addEventListener('click', stop);
  recorder.start();

  setUIState('started');
}

function stop() {
  recorder.stop();
}
function restart() {
  recorder.stop();
  recorder.start();
}

async function saveFile(blob: Blob) {
  statusMessage.textContent = 'uploading video...';
  // e.g. "video/webm;codecs=vp8,opus"
  console.log('save video type:', blob.type);
  let ext = blob.type.split(';')[0].split('/')[1];
  let filename = 'record.' + ext;
  let file = new File([blob], filename, {
    type: blob.type,
    lastModified: Date.now(),
  });
  let formData = new FormData();
  formData.set('file', file);
  formData.set('sampler', samplerInput.value);
  formData.set('action_id', String(curSession));
  let resP = fetch('/file', {
    method: 'POST',
    body: formData,
  });
  resP.catch(() => {
    statusMessage.textContent = 'Network Error';
  });
  let res = await resP;
  let jsonP = res.json();
  jsonP.catch(() => {
    statusMessage.textContent = res.statusText;
  });
  let json = await jsonP;
  if (json.error) {
    statusMessage.textContent = json.error;
    return;
  }
  statusMessage.textContent = 'uploaded video.';
}

const context = canvas.getContext('2d')!;
if (!context) {
  console.error('Failed to get 2D context for the canvas.');
  throw new Error('canvas not supported');
}
const drawingUtils = new DrawingUtils(context);
async function predictWebcam() {
  let faceLandmarker = await faceLandmarkerPromise;

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  let videoRect = video.getBoundingClientRect();

  if (runningMode === 'IMAGE') {
    runningMode = 'VIDEO';
    await faceLandmarker.setOptions({ runningMode: runningMode });
  }
  let startTimeMs = performance.now();
  let results = faceLandmarker.detectForVideo(video, startTimeMs);

  context.font = '50px Arial';
  context.fillStyle = 'red';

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
  let top = Number.MAX_SAFE_INTEGER;
  let right = Number.MAX_SAFE_INTEGER;
  let bottom = Number.MIN_SAFE_INTEGER;
  let left = Number.MIN_SAFE_INTEGER;

  for (const landmarks of results.faceLandmarks) {
    for (let landmark of landmarks) {
      let yTop = landmark.y * canvas.height;
      let yBottom = landmark.y * canvas.height;
      let xRight = landmark.x * canvas.width;
      let xLeft = landmark.x * canvas.width;
      if (yTop < top) top = yTop;
      if (yBottom > bottom) bottom = yBottom;
      if (xRight < right) right = xRight;
      if (xLeft > left) left = xLeft;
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

  let messageText = '';

  if (bottom == Number.MAX_SAFE_INTEGER || right == Number.MAX_SAFE_INTEGER || left <= 0 || top <= 0) {
    withinTheSquare = false;
    message.hidden = false;
    messageText = 'User out of Camera';
    restart();
    message.classList.add('show');
  } else if (right < rectXOuter && left > rectXOuter + rectWidthOuter && top < rectYOuter && bottom > rectYOuter + rectHeightOuter) {
    messageText = 'Please keep the face in the centre of the Green Rectangle.';
    message.hidden = false;
    message.classList.add('show');
    withinTheSquare = false;
    restart();
  } else if (right < rectXOuter || left > rectXOuter + rectWidthOuter || top < rectYOuter || bottom > rectYOuter + rectHeightOuter) {
    messageText = 'Please keep the face within the Green Rectangle.';
    message.hidden = false;
    message.classList.add('show');
    withinTheSquare = false;
    restart();
  } else if (!(right < rectXInner && left > rectXInner + rectWidthInner) || !(top < rectYInner && bottom > rectYInner + rectHeightInner)) {
    messageText = 'Closer';
    message.hidden = false;
    message.classList.add('show');
    withinTheSquare = false;
    restart();
  } else {
    withinTheSquare = true;
    message.hidden = true;
    messageText = '';
    message.classList.remove('show');
  }

  console.log('within the square: ', withinTheSquare);

  if (countTimeDiff() >= 10) {
    stop();
    countDown.innerHTML = String(10 - countTimeDiff());
    recorderMessage.innerHTML = 'Recorder stopped. Please move on to the next action.';
  } else if (!withinTheSquare) {
    startTime = Date.now();
    countDown.innerHTML = String(10 - countTimeDiff());
    recorderMessage.innerHTML = 'Recorder restarted';
  } else {
    countDown.innerHTML = String(10 - countTimeDiff());
    recorderMessage.innerHTML = 'Recording';
  }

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

  boxContainer.style.height = videoRect.height + 'px';
  boxContainer.style.width = videoRect.width + 'px';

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
    drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, { color: '#E0E0E0' });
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

function querySelector<T extends HTMLElement>(selector: string, parent = document) {
  let element = parent.querySelector<T>(selector);
  if (!element) {
    throw new Error('failed to locate element, selector: ' + selector);
  }
  return element;
}

async function call_api<T>(url: string, parser: Parser<T>, callback: (data: T) => void) {
  let method = 'GET';

  let res: Response;
  try {
    // let api_origin = 'http://127.0.0.1:8100/';
    let api_origin = '';
    res = await fetch(api_origin + url, { method });
  } catch (error) {
    console.error('network error:', { method, url });
    return showError('Failed to connect to server');
  }

  let json: any;
  try {
    json = await res.json();
  } catch (error) {
    console.error('received non-json response:', { method, url });
    return showError('Unexpected result (non-json)');
  }

  if (json.error) {
    console.error('api error:', { method, url, error: json.error });
    return showError(json.error);
  }

  let data: T;
  try {
    data = parser.parse(json, { name: 'res.json()' });
  } catch (error) {
    console.error('unexpected json response:', {
      method: 'GET',
      url,
      expected: parser.sampleValue,
      received: json,
    });
    return showError(`Unexpected result: ` + String(error).replace('TypeError: ', ''));
  }

  callback(data);
}

function showError(message: string) {
  // alert(message);
  Swal.fire({
    title: 'API Error',
    text: message,
    icon: 'error',
  });
}
