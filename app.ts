let video = document.querySelector('#camVideo') as HTMLVideoElement
let startBtn = document.querySelector('#startBtn') as HTMLButtonElement
let stopBtn = document.querySelector('#stopBtn') as HTMLButtonElement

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
  // e.g. "video/webm;codecs=vp8,opus"
  let ext = blob.type.split(';')[0].split('/')[1]
  let filename = 'record.' + ext
  let file = new File([blob], filename, {
    type: blob.type,
    lastModified: Date.now(),
  })
  let formData = new FormData()
  formData.set('file', file)
}

setUIState('stopped')
