let video = document.querySelector('#camVideo') as HTMLVideoElement
let startBtn = document.querySelector('#startBtn') as HTMLButtonElement
let stopBtn = document.querySelector('#stopBtn') as HTMLButtonElement
let statusMessage = document.querySelector('#statusMessage') as HTMLElement
let samplerInput = document.querySelector('#samplerInput') as HTMLInputElement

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
  video.srcObject = stream
  setUIState('started')
  function stop() {
    recorder.stop()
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
