let audioFile = querySelector('#audioFile') as HTMLInputElement

let recordButton = querySelector('#record-button') as HTMLButtonElement
let analyzeButton = querySelector('#analyze-button') as HTMLButtonElement
let playButton = querySelector('#play-button') as HTMLButtonElement

let result = querySelector('#result')

let speedInput = querySelector('#speed-input') as HTMLInputElement
let speedValue = querySelector('#speed-value') as HTMLSpanElement

let audio = querySelector('#audio') as HTMLAudioElement

let audioCanvas = querySelector('#audio-canvas') as HTMLCanvasElement
let audioContext = audioCanvas.getContext('2d')!

let progressCanvas = querySelector('#progress-canvas') as HTMLCanvasElement
let progressContext = progressCanvas.getContext('2d')!

let fftCanvas = querySelector('#fft-canvas') as HTMLCanvasElement
let fftContext = fftCanvas.getContext('2d')!

analyzeButton.onclick = analyzeAudio
audioFile.onchange = analyzeAudio

speedInput.oninput = updateSpeed
updateSpeed()

let width = 1200
let height = 220

audioCanvas.width = width
audioCanvas.height = height

progressCanvas.width = width
progressCanvas.height = height

fftCanvas.width = width
fftCanvas.height = height

audioCanvas.onclick = event => {
  let rect = audioCanvas.getBoundingClientRect()
  let x = event.clientX - rect.left
  let progress = x / width
  audio.currentTime = progress * audio.duration
}

recordButton.onclick = recordAudio

async function recordAudio() {
  let stream = await navigator.mediaDevices.getUserMedia({
    audio: true,
  })
  let audioContext = new AudioContext()
  let source = audioContext.createMediaStreamSource(stream)
  let analyzer = audioContext.createAnalyser()
  source.connect(analyzer)

  analyzer.fftSize = 2048
  let bufferLength = analyzer.frequencyBinCount
  let dataArray = new Float32Array(bufferLength)

  // TODO: take reference on https://www.tensorflow.org/tutorials/audio/simple_audio and https://github.com/lvillasen/Spectrogram
  function tick() {
    // analyzer.getFloatFrequencyData(dataArray)
    // let { min, max, range, normalized } = normalizeAudioData(dataArray)
    // let min = -165
    // let max = -55
    // let range = max - min
    // let normalized = dataArray.map(value => (value - min) / range)
    // result.textContent = `Min: ${min.toFixed(2)}, Max: ${max.toFixed(
    //   2,
    // )}, Range: ${range.toFixed(2)}`
    // drawFFT(normalized)

    analyzer.getFloatTimeDomainData(dataArray)
    let max = dataArray[0]
    let min = dataArray[0]
    for (let i = 0; i < bufferLength; i++) {
      let value = dataArray[i]
      if (value > max) max = value
      if (value < min) min = value
    }
    let range = max - min
    result.textContent = `Min: ${min.toFixed(2)}, Max: ${max.toFixed(
      2,
    )}, Range: ${range.toFixed(2)}`

    let canvas = fftCanvas
    let context = fftContext
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.lineWidth = 2
    context.strokeStyle = 'rgb(0 0 0)'
    context.beginPath()
    let sliceWidth = canvas.width / bufferLength
    let x = 0
    for (let i = 0; i < bufferLength; i++) {
      let value = dataArray[i] + 1
      let y = value * (canvas.height / 2)
      if (i === 0) {
        context.moveTo(x, y)
      } else {
        context.lineTo(x, y)
      }
      // context.fillStyle = 'red'
      // context.fillRect(x, y, 1, 1)
      x += sliceWidth
    }
    context.lineTo(canvas.width, canvas.height / 2)
    context.stroke()

    requestAnimationFrame(tick)
  }
  tick()
}

async function analyzeAudio() {
  let file = audioFile.files?.[0]
  if (!file) return

  let reader = new FileReader()
  reader.readAsArrayBuffer(file)
  await new Promise(resolve => {
    reader.onload = resolve
  })
  let arrayBuffer = reader.result as ArrayBuffer
  if (!arrayBuffer) return

  reader = new FileReader()
  reader.readAsDataURL(file)
  await new Promise(resolve => {
    reader.onload = resolve
  })
  let dataURL = reader.result as string
  if (!dataURL) return

  let audioContext = new AudioContext({
    //	sampleRate: 16000
  })
  let audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
  let duration = audioBuffer.duration
  let sampleRate = audioBuffer.sampleRate
  let channelCount = audioBuffer.numberOfChannels
  let frameLength = audioBuffer.length

  let audioData = getAudioData(audioBuffer)
  let { max, min, range, normalized } = normalizeAudioData(audioData)
  let volume = getAudioVolume(audioData)

  console.log({ audioData, normalized })

  let timestamps = detectTimestamps(normalized, sampleRate)
  console.log({ timestamps })

  result.textContent = Object.entries({
    'Duration': duration.toFixed(2) + 's',
    'Sample Rate': sampleRate / 1000 + 'kHz',
    'Channel Count': channelCount,
    'Frame Length': frameLength.toLocaleString(),
    'Min': min.toLocaleString(),
    'Max': max.toLocaleString(),
    'Range': range.toLocaleString(),
    'Volume': volume.toLocaleString(),
  })
    .map(([key, value]) => `${key}: ${value}`)
    .join(', ')

  drawAudio(normalized)

  playButton.onclick = () => {
    audio.src = dataURL
    audio.playbackRate = speedInput.valueAsNumber
    audio.play()
    tick()
  }

  function tick() {
    if (audio.ended) {
      return
    }
    let progress = audio.currentTime / duration
    drawProgress(progress)
    requestAnimationFrame(tick)
  }
}

function getAudioData(audioBuffer: AudioBuffer) {
  let channelCount = audioBuffer.numberOfChannels
  if (channelCount == 1) {
    return audioBuffer.getChannelData(0)
  }
  let frameLength = audioBuffer.length

  let channels = Array.from({ length: channelCount }, (_, i) =>
    audioBuffer.getChannelData(i),
  )

  let audioData = new Float32Array(frameLength)
  for (let frame = 0; frame < frameLength; frame++) {
    let acc = 0
    for (let channel = 0; channel < channelCount; channel++) {
      acc += channels[channel][frame]
    }
    audioData[frame] = acc / channelCount
  }
  return audioData
}

function normalizeAudioData(audioData: Float32Array) {
  let max = audioData[0]
  let min = audioData[0]
  let frameLength = audioData.length
  for (let frame = 1; frame < frameLength; frame++) {
    let value = audioData[frame]
    if (value > max) max = value
    if (value < min) min = value
  }
  let range = max - min
  let normalized = audioData.map(value => (value - min) / range)
  return { max, min, range, normalized }
}

function getAudioVolume(audioData: Float32Array) {
  let max = Math.abs(audioData[0])
  let frameLength = audioData.length
  for (let frame = 1; frame < frameLength; frame++) {
    let value = Math.abs(audioData[frame])
    if (value > max) max = value
  }
  return max
}

function drawAudio(normalized: Float32Array) {
  drawPoints(audioCanvas, audioContext, normalized, 'red')
}

function drawPoints(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  points: Float32Array,
  color: string,
) {
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = color
  let frameLength = points.length
  for (let frame = 0; frame < frameLength; frame++) {
    let value = points[frame]
    let x = (frame / frameLength) * canvas.width
    let y = (1 - value) * canvas.height
    let width = 1
    let height = 1
    context.fillRect(x, y, width, height)
  }
}

function drawProgress(progress: number) {
  let canvas = progressCanvas
  let context = progressContext
  context.clearRect(0, 0, canvas.width, canvas.height)
  let left = progress * canvas.width
  let width = 1
  let height = canvas.height
  let top = 0
  context.fillStyle = 'blue'
  context.fillRect(left, top, width, height)
}

function drawFFT(fftData: Float32Array) {
  drawPoints(fftCanvas, fftContext, fftData, 'red')
}

function updateSpeed() {
  speedValue.textContent = speedInput.value
  audio.playbackRate = speedInput.valueAsNumber
}

type Timestamps = {
  start_time: number[]
  end_time: number[]
  volume_level: number[] // 1 | 0.5
}

function detectTimestamps(
  normalized: Float32Array,
  sampleRate: number,
): Timestamps {
  let frameLength = normalized.length
  let timestamps: Timestamps = {
    start_time: [],
    end_time: [],
    volume_level: [],
  }

  let IDLE = 0
  let STARTED = 1
  let state = IDLE
  let level = 0

  for (let frame = 0; frame < frameLength; frame++) {
    let value = Math.abs((normalized[frame] - 0.5) * 2)
    if (value > 0.5) {
      // > 0.5
      if (state == IDLE) {
        let timestamp = frame / sampleRate
        timestamps.start_time.push(timestamp)
        state = STARTED
      }
      level = 1
    } else {
      // <= 0.5
      if (state == STARTED) {
        let timestamp = frame / sampleRate
        timestamps.end_time.push(timestamp)
        timestamps.volume_level.push(level)
        state = IDLE
      }
      level = 0
    }
  }
  return timestamps
}

function querySelector(selector: string) {
  let element = document.querySelector(selector)
  if (!element) {
    throw new Error(`Element with selector ${selector} not found`)
  }
  return element
}

analyzeAudio()
