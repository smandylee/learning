import {
  FaceLandmarker,
  FilesetResolver,
  DrawingUtils,
} from '@mediapipe/tasks-vision'
import { registerDevice, reportError } from './api/device'
import {
  getActionName,
  getActions,
  getCompletedActionIds,
  markActionSampleFinal,
  submitActionSample,
} from './api/action'
import { showError } from './error'
import { Parser, object, string } from 'cast.ts'
import { uploadFiles } from './api/upload-files'
import { checkSamplerCode } from './api/sampler'

let target_duration = 15
let device_id_promise = autoLoadDeviceID()

window.addEventListener('error', async event => {
  try {
    let device_id = await device_id_promise
    let error = event.error || {}
    await reportError({
      body: {
        error: String(error),
        name: error.name,
        message: error.message,
        stack: error.stack,
        device_id,
      },
    })
  } catch (error) {
    statusMessage.textContent = String(error)
  }
})

async function autoLoadDeviceID(): Promise<number> {
  let device_id = +localStorage.getItem('device_id_v2')!
  if (device_id) {
    return device_id
  }
  try {
    let json = await registerDevice({
      body: { user_agent: navigator.userAgent },
    })
    localStorage.setItem('device_id_v2', json.device_id.toString())
    return json.device_id
  } catch (error) {
    statusMessage.textContent = String(error)
    throw error
  }
}

let video = querySelector('#camVideo') as HTMLVideoElement
let actionVideo = querySelector('#actionVideo') as HTMLVideoElement
let startBtn = querySelector('#startBtn') as HTMLButtonElement
let stopBtn = querySelector('#stopBtn') as HTMLButtonElement
let actionName = querySelector('#actionName') as HTMLElement
let samplerInput = querySelector('#samplerInput') as HTMLInputElement
let boxContainer = querySelector('.boxContainer') as HTMLElement
let message = querySelector('#message') as HTMLDivElement
let canvas = querySelector('#output_canvas') as HTMLCanvasElement

let countDown = querySelector('.countDown') as HTMLElement
let statusMessage = querySelector('#statusMessage') as HTMLElement

let videoSelectBtn = querySelector('#videoSelectBtn') as HTMLButtonElement
let videoTitle = querySelector('.videoTitle') as HTMLElement
let actionDialog = querySelector('#actionDialog') as HTMLDialogElement
let videoDialog = querySelector('#videoDialog') as HTMLDialogElement
let replayBtn = querySelector('#replayBtn') as HTMLButtonElement
let selectBtn = querySelector('#selectBtn') as HTMLButtonElement
let closeBtn1 = querySelector('#closeBtn') as HTMLButtonElement
let closeBtn2 = querySelector('#closeBtn2') as HTMLButtonElement
let cardTemplate = querySelector('.card') as HTMLDivElement
let cardList = cardTemplate.parentElement!
let cameraControl = querySelector('#cameraControl') as HTMLButtonElement

cardTemplate.remove()

samplerInput.value = localStorage.getItem('sampler') || ''

let curSession: number = -1
let videoSession: number = -1

async function loadActionList() {
  let { completed_actions } = await loadCompletedActions()
  let { actions } = await getActions({})
  cardList.innerHTML = ''
  for (let action of actions) {
    let node = cardTemplate.cloneNode(true) as HTMLDivElement
    querySelector('.action-title', node).textContent = action.name
    querySelector('.action-desc', node).textContent = action.desc
    let statusM = querySelector('.statusM', node)

    let imageDiv = querySelector('.imageDiv', node)
    let recordList = querySelector('.record--list', node)
    let recordItemTemplate = querySelector('.record--item', recordList)
    recordItemTemplate.remove()

    let records =
      completed_actions.find(item => item.action_id == action.id)?.records || []

    for (let record of records) {
      let recordItem = recordItemTemplate.cloneNode(true) as HTMLElement

      if (record.mark_final_time) {
        recordItem.classList.add('final')
      }

      querySelector('.record--upload-time', recordItem).textContent = new Date(
        record.upload_time,
      ).toLocaleString()

      let video = querySelector(
        '.record--video',
        recordItem,
      ) as HTMLVideoElement
      video.src = '/uploads/sample/' + record.filename
      video.onplay = () => {
        video.onclick = () => {
          video.pause()
        }
      }
      video.onpause = () => {
        video.onclick = () => {
          video.play()
        }
      }

      querySelector('.record--mark-button', recordItem).onclick = async () => {
        await markActionSampleFinal({
          params: { record_id: record.record_id },
        })
        recordList
          .querySelectorAll('.record--item')
          .forEach(item => item.classList.remove('final'))
        recordItem.classList.add('final')
      }

      recordList.appendChild(recordItem)
    }

    let exists = records.length > 0
    if (exists) {
      statusM.textContent = '(Finished)'
      statusM.style.border = '2px solid green'
      statusM.style.padding = '2px'
      imageDiv.remove()
    } else if (samplerInput.value != '') {
      statusM.textContent = '(Not Finished)'
      statusM.style.border = '2px solid red'
      statusM.style.padding = '2px'
      recordList.remove()
    }

    let watchButton = querySelector('.watch-button', node) as HTMLButtonElement
    videoSession = action.id

    watchButton.addEventListener('click', () => {
      console.log('actionVideoInfo[id]: ', action)
      // videoDialog.showModal();
      videoDialog.open = true
      actionDialog.open = false
      videoSession = action.id
      videoTitle.innerHTML = action.name
      actionVideo.src = '/file/' + action.video_file
      actionVideo.play()
      console.log('video section: ', videoSession)
    })
    cardList.appendChild(node)
  }
}

async function loadCompletedActions() {
  let sampler = samplerInput.value.trim()
  localStorage.setItem('sampler', sampler)
  if (!sampler) {
    return { completed_actions: [] }
  }
  let { completed_actions } = await getCompletedActionIds({
    query: { sampler_code: samplerInput.value },
  })
  return { completed_actions }
}

function replay(): void {
  actionVideo.currentTime = 0
  actionVideo.play()
}

actionVideo.addEventListener('ended', () => {
  selectBtn.disabled = false
})

videoSelectBtn.addEventListener('click', () => {
  console.log('videoSelvideoSelectBtnectBtn is clicked.')
  loadActionList()

  // actionDialog.showModal();
  actionDialog.open = true
})

replayBtn.addEventListener('click', () => {
  replay()
})

selectBtn.addEventListener('click', async () => {
  curSession = videoSession

  let json = await getActionName({ params: { action_id: curSession } })
  console.log('actionInfo', json)

  if (samplerInput.value != '') {
    setUIState('stopped')
  }
  statusMessage.innerHTML = 'Please click start.'
  actionName.innerHTML = json.action_name
  videoDialog.open = true
  actionDialog.open = false
  videoDialog.open = false
  cameraControl.disabled = false
  selectBtn.disabled = true
})

let front = false
cameraControl.addEventListener('click', () => {
  let display_text = front ? 'back' : 'front'
  cameraControl.textContent = 'Now: ' + display_text
  front = !front
})

closeBtn1.addEventListener('click', () => {
  // actionDialog.close();
  actionDialog.open = false
})
closeBtn2.addEventListener('click', () => {
  actionDialog.open = true
  // videoDialog.close();
  videoDialog.open = false
  selectBtn.disabled = true
})

let faceLandmarkerPromise = createFaceLandmarker()
let runningMode: 'IMAGE' | 'VIDEO' = 'IMAGE'

let withinTheSquare: Boolean = true
let synth = window.speechSynthesis
let utterance = new SpeechSynthesisUtterance('')

async function createFaceLandmarker() {
  console.log('createFaceLandmarker() run successfully')
  const filesetResolver = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm',
  )
  return await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: 'GPU',
    },
    outputFaceBlendshapes: true,
    runningMode,
    numFaces: 1,
  })
}

samplerInput.addEventListener('change', async () => {
  if (!samplerInput.value) {
    startBtn.disabled = true
    return
  }
  let json = await checkSamplerCode({ params: { code: samplerInput.value } })
  if (!json.found) {
    statusMessage.innerHTML = 'Sampler code not registered'
    startBtn.disabled = true
    return
  }
  statusMessage.innerHTML = 'Sampler code matched'
  if (curSession == -1) {
    statusMessage.innerHTML = 'Please choose a action to start.'
    return
  }
  startBtn.disabled = false
})

startBtn.addEventListener('click', () => {
  // startBtn.disabled = true
  // stopBtn.disabled = false
  setUIState('started')
  actionCamera.startCamera()
  cameraControl.disabled = true
  utterance.text = 'Started'
  synth.speak(utterance)
})

stopBtn.addEventListener('click', () => {
  startBtn.disabled = false
  stopBtn.disabled = true
  actionCamera.stopCamera()
})

function setUIState(mode: 'started' | 'stopped') {
  startBtn.disabled = mode == 'started'
  stopBtn.disabled = mode == 'stopped'
  cameraControl.disabled = mode == 'started'
  cameraControl.disabled = mode == 'stopped'
}

// let recorder: any

let startTime: number
let recorded = false

function countTimeDiff(): number {
  let timeDiff = Date.now() - startTime
  return parseInt(String(timeDiff / 1000))
}

function detectVideoMimeType() {
  if (MediaRecorder.isTypeSupported('video/webm')) {
    return 'video/webm'
  }
  if (MediaRecorder.isTypeSupported('video/mp4')) {
    return 'video/mp4'
  }
  alert('meida recorder unsupported')
  throw new Error('meida recorder unsupported')
}

async function start_v1() {
  recorded = false
  startTime = Date.now()

  let stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: front ? 'user' : 'environment' },
    audio: true,
  })

  video.srcObject = stream
  // canvas.height = video.videoHeight
  canvas.height = parseFloat(video.style.height)
  canvas.hidden = false
  message.hidden = false

  video.addEventListener('loadeddata', () => predictWebcam(recorder))

  let recorder = new MediaRecorder(stream, {
    mimeType: detectVideoMimeType(),
  })

  let buffer = []

  recorder.ondataavailable = event => {
    if (!withinTheSquare || !recorded) return

    saveFile(event.data)

    video.srcObject = null
    for (let track of stream.getTracks()) {
      track.stop()
    }

    setUIState('stopped')
  }

  stopBtn.addEventListener('click', () => recorder.stop())
  recorder.start()

  setUIState('started')
}

class ActionCamera {
  streamPromise?: Promise<MediaStream>
  recorder?: ActionRecorder
  detectFaceTimer?: any

  async startCamera() {
    this.stopCamera()
    this.streamPromise = navigator.mediaDevices.getUserMedia({
      video: { facingMode: front ? 'user' : 'environment' },
      audio: true,
    })
    let stream = await this.streamPromise
    video.onloadeddata = () => {
      this.detectFace()
    }
    video.srcObject = stream
    canvas.height = parseFloat(video.style.height)
    canvas.hidden = false
    message.hidden = false
    setUIState('started')
  }

  async stopCamera() {
    this.stopRecorder()
    if (this.detectFaceTimer) {
      cancelAnimationFrame(this.detectFaceTimer)
    }
    if (!this.streamPromise) return
    let stream = await this.streamPromise
    for (let track of stream.getTracks()) {
      track.stop()
    }
    setUIState('stopped')
  }

  async detectFace() {
    let faceLandmarker = await faceLandmarkerPromise
    let videoRect = video.getBoundingClientRect()

    // canvas.width = video.videoWidth
    canvas.width = videoRect.width
    // canvas.height = video.videoHeight
    canvas.height = videoRect.height

    context.font = '50px Arial'
    context.fillStyle = 'red'

    //OuterBox
    // Calculate rectangle dimensions based on canvas size
    const rectWidthOuter = canvas.width / 2
    const rectHeightOuter = canvas.height / 1.5

    // Calculate rectangle position to center it
    const rectXOuter = (canvas.width - rectWidthOuter) / 2
    const rectYOuter = (canvas.height - rectHeightOuter) / 2

    context.strokeStyle = 'rgba(0, 255, 0, 0.9)' // Set border color
    context.lineWidth = 8 // Set border width
    context.strokeRect(rectXOuter, rectYOuter, rectWidthOuter, rectHeightOuter)

    //InnerBox
    // Calculate rectangle dimensions based on canvas size
    const rectWidthInner = canvas.width / 6
    const rectHeightInner = canvas.height / 4.5

    // Calculate rectangle position to center it
    const rectXInner = (canvas.width - rectWidthInner) / 2
    const rectYInner = (canvas.height - rectHeightInner) / 2

    context.strokeStyle = 'rgba(255, 0, 0, 0.9)' // Set border color
    context.lineWidth = 5 // Set border width
    context.strokeRect(rectXInner, rectYInner, rectWidthInner, rectHeightInner)

    if (runningMode === 'IMAGE') {
      runningMode = 'VIDEO'
      await faceLandmarker.setOptions({ runningMode: runningMode })
    }
    let startTimeMs = performance.now()
    let results = faceLandmarker.detectForVideo(video, startTimeMs)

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

    let messageText = ''
    //TODO checking is the prediction needed
    let predictEnable = true
    if (!predictEnable) {
      message.hidden = true
      messageText = ''
      message.classList.remove('show')
      if (!this.recorder) {
        this.startRecorder()
      }
    } else if (
      bottom == Number.MAX_SAFE_INTEGER ||
      right == Number.MAX_SAFE_INTEGER ||
      left <= 0 ||
      top <= 0
    ) {
      withinTheSquare = false
      message.hidden = false
      messageText = 'User out of Camera'
      this.stopRecorder()
      message.classList.add('show')
    } else if (
      right < rectXOuter &&
      left > rectXOuter + rectWidthOuter &&
      top < rectYOuter &&
      bottom > rectYOuter + rectHeightOuter
    ) {
      messageText = 'Please keep the face in the centre of the Green Rectangle.'
      message.hidden = false
      message.classList.add('show')
      withinTheSquare = false
      this.stopRecorder()
    } else if (
      right < rectXOuter ||
      left > rectXOuter + rectWidthOuter ||
      top < rectYOuter ||
      bottom > rectYOuter + rectHeightOuter
    ) {
      messageText = 'Please keep the face within the Green Rectangle.'
      message.hidden = false
      message.classList.add('show')
      withinTheSquare = false
      this.stopRecorder()
    } else if (
      !(right < rectXInner && left > rectXInner + rectWidthInner) ||
      !(top < rectYInner && bottom > rectYInner + rectHeightInner)
    ) {
      messageText = 'Closer'
      message.hidden = false
      message.classList.add('show')
      withinTheSquare = false
      this.stopRecorder()
    } else {
      withinTheSquare = true
      message.hidden = true
      messageText = ''
      message.classList.remove('show')
      if (!this.recorder) {
        this.startRecorder()
      }
    }
    message.textContent = messageText

    console.log('within the square: ', withinTheSquare)

    let duration = this.recorder?.getDuration() || 0
    countDown.innerHTML = String(target_duration - Math.floor(duration / 1000))

    if (duration >= target_duration * 1000) {
      this.recorder!.complete()
      message.hidden = true
      statusMessage.innerHTML = 'Uploading record...'
      return
    } else if (!withinTheSquare) {
      statusMessage.innerHTML = 'Recorder restarted'
    } else {
      statusMessage.innerHTML = 'Recording'
    }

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
        { color: '#E0E0E0' },
      )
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

    this.detectFaceTimer = requestAnimationFrame(() => this.detectFace())
  }

  async startRecorder() {
    this.stopRecorder()
    if (!this.streamPromise) return
    let stream = await this.streamPromise
    this.recorder = new ActionRecorder(stream)
  }

  async stopRecorder() {
    this.recorder?.cancel()
    this.recorder = undefined
  }
}

class ActionRecorder {
  mediaRecorder: MediaRecorder
  buffer: Blob[] = []
  isCompleted = false
  startTime = Date.now()

  constructor(private stream: MediaStream) {
    this.mediaRecorder = new MediaRecorder(this.stream, {
      mimeType: detectVideoMimeType(),
    })
    this.mediaRecorder.ondataavailable = event => {
      this.buffer.push(event.data)
      if (this.isCompleted) {
        this.save()
      }
    }
    this.mediaRecorder.start()
  }

  getDuration() {
    return Date.now() - this.startTime
  }

  cancel() {
    this.isCompleted = false
    this.mediaRecorder.stop()
  }

  complete() {
    this.isCompleted = true
    this.mediaRecorder.stop()
  }

  private async save() {
    let blob = new Blob(this.buffer, { type: this.mediaRecorder.mimeType })
    saveFile(blob)
  }
}

async function saveFile(blob: Blob) {
  statusMessage.textContent = 'uploading video...'
  canvas.hidden = true
  message.hidden = true

  // e.g. "video/webm;codecs=vp8,opus"
  console.log('save video type:', blob.type)
  let ext = blob.type.split(';')[0].split('/')[1]
  let filename = 'record.' + ext
  let file = new File([blob], filename, {
    type: blob.type,
    lastModified: Date.now(),
  })

  console.log('file: ', file)

  try {
    let uploadFilesResult = await uploadFiles([file])
    submitActionSample({
      body: {
        action_id: curSession,
        file_id: uploadFilesResult.files[0].id,
        sampler_code: samplerInput.value,
      },
    })
    statusMessage.textContent = 'uploaded video.'
    utterance.text = statusMessage.textContent
    synth.speak(utterance)
    cameraControl.disabled = false
    setUIState('stopped')
  } catch (error) {
    statusMessage.textContent = String(error)
  }
}

const context = canvas.getContext('2d')!
if (!context) {
  console.error('Failed to get 2D context for the canvas.')
  throw new Error('canvas not supported')
}
const drawingUtils = new DrawingUtils(context)
if (!drawingUtils) {
  throw new Error('drawingUtils failed')
}

async function predictWebcam(recorder: MediaRecorder) {
  function restart() {
    recorder.stop()
    recorder.start()
  }

  let faceLandmarker = await faceLandmarkerPromise
  let videoRect = video.getBoundingClientRect()

  // canvas.width = video.videoWidth
  canvas.width = videoRect.width
  // canvas.height = video.videoHeight
  canvas.height = videoRect.height

  if (runningMode === 'IMAGE') {
    runningMode = 'VIDEO'
    await faceLandmarker.setOptions({ runningMode: runningMode })
  }
  let startTimeMs = performance.now()
  let results = faceLandmarker.detectForVideo(video, startTimeMs)

  context.font = '50px Arial'
  context.fillStyle = 'red'

  //OuterBox
  // Calculate rectangle dimensions based on canvas size
  const rectWidthOuter = canvas.width / 2
  const rectHeightOuter = canvas.height / 1.5

  // Calculate rectangle position to center it
  const rectXOuter = (canvas.width - rectWidthOuter) / 2
  const rectYOuter = (canvas.height - rectHeightOuter) / 2

  context.strokeStyle = 'rgba(0, 255, 0, 0.9)' // Set border color
  context.lineWidth = 8 // Set border width
  context.strokeRect(rectXOuter, rectYOuter, rectWidthOuter, rectHeightOuter)

  //InnerBox
  // Calculate rectangle dimensions based on canvas size
  const rectWidthInner = canvas.width / 6
  const rectHeightInner = canvas.height / 4.5

  // Calculate rectangle position to center it
  const rectXInner = (canvas.width - rectWidthInner) / 2
  const rectYInner = (canvas.height - rectHeightInner) / 2

  context.strokeStyle = 'rgba(255, 0, 0, 0.9)' // Set border color
  context.lineWidth = 5 // Set border width
  context.strokeRect(rectXInner, rectYInner, rectWidthInner, rectHeightInner)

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
    message.classList.add('show')
  }, 0)

  // Hide the message after 2 seconds (adjust as needed)
  setTimeout(() => {
    message.classList.remove('show')
    message.hidden = true
  }, 1000)

  let messageText = ''

  if (
    bottom == Number.MAX_SAFE_INTEGER ||
    right == Number.MAX_SAFE_INTEGER ||
    left <= 0 ||
    top <= 0
  ) {
    withinTheSquare = false
    message.hidden = false
    messageText = 'User out of Camera'
    restart()
    message.classList.add('show')
  } else if (
    right < rectXOuter &&
    left > rectXOuter + rectWidthOuter &&
    top < rectYOuter &&
    bottom > rectYOuter + rectHeightOuter
  ) {
    messageText = 'Please keep the face in the centre of the Green Rectangle.'
    message.hidden = false
    message.classList.add('show')
    withinTheSquare = false
    restart()
  } else if (
    right < rectXOuter ||
    left > rectXOuter + rectWidthOuter ||
    top < rectYOuter ||
    bottom > rectYOuter + rectHeightOuter
  ) {
    messageText = 'Please keep the face within the Green Rectangle.'
    message.hidden = false
    message.classList.add('show')
    withinTheSquare = false
    restart()
  } else if (
    !(right < rectXInner && left > rectXInner + rectWidthInner) ||
    !(top < rectYInner && bottom > rectYInner + rectHeightInner)
  ) {
    messageText = 'Closer'
    message.hidden = false
    message.classList.add('show')
    withinTheSquare = false
    restart()
  } else {
    withinTheSquare = true
    message.hidden = true
    messageText = ''
    message.classList.remove('show')
  }

  console.log('within the square: ', withinTheSquare)

  countDown.innerHTML = String(target_duration - countTimeDiff())
  if (countTimeDiff() >= 10) {
    recorder.stop()
    recorded = true
    // message.classList.remove('show')

    message.hidden = true
    statusMessage.innerHTML =
      'Recorder stopped. Please move on to the next action.'
    return
  } else if (!withinTheSquare) {
    startTime = Date.now()
    statusMessage.innerHTML = 'Recorder restarted'
  } else {
    statusMessage.innerHTML = 'Recording'
  }

  message.textContent = messageText

  // context.fillStyle = 'red'
  // context.fillRect(0, top, 100, 100)
  // faceBoxTop.style.top = top * (canvasRect.height / canvas.height) + 'px'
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
      { color: '#E0E0E0' },
    )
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
  window.requestAnimationFrame(() => predictWebcam(recorder))
}

let actionCamera = new ActionCamera()

function querySelector<T extends HTMLElement>(
  selector: string,
  parent: ParentNode = document,
) {
  let element = parent.querySelector<T>(selector)
  if (!element) {
    throw new Error('failed to locate element, selector: ' + selector)
  }
  return element
}
