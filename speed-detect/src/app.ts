let audioFile = querySelector('#audioFile') as HTMLInputElement

let recordButton = querySelector('#record-button') as HTMLButtonElement
let analyzeButton = querySelector('#analyze-button') as HTMLButtonElement
let playButton = querySelector('#play-button') as HTMLButtonElement

let audioMessage = querySelector('#audio-message') as HTMLParagraphElement
let timeDomainMessage = querySelector('#time-domain-message') as HTMLDivElement
let frequencyMessage = querySelector('#frequency-message') as HTMLDivElement
let spectrogramMessage = querySelector('#spectrogram-message') as HTMLDivElement

let speedInput = querySelector('#speed-input') as HTMLInputElement
let speedValue = querySelector('#speed-value') as HTMLSpanElement

let audio = querySelector('#audio') as HTMLAudioElement

let audioCanvas = querySelector('#audio-canvas') as HTMLCanvasElement
let audioContext = audioCanvas.getContext('2d')!

let progressCanvas = querySelector('#progress-canvas') as HTMLCanvasElement
let progressContext = progressCanvas.getContext('2d')!

let timeDomainCanvas = querySelector('#time-domain-canvas') as HTMLCanvasElement
let timeDomainContext = timeDomainCanvas.getContext('2d')!

let frequencyCanvas = querySelector('#frequency-canvas') as HTMLCanvasElement
let frequencyContext = frequencyCanvas.getContext('2d')!

let spectrogramCanvas = querySelector(
  '#spectrogram-canvas',
) as HTMLCanvasElement
let spectrogramContext = spectrogramCanvas.getContext('2d')!

analyzeButton.onclick = analyzeAudio
audioFile.onchange = analyzeAudio

speedInput.oninput = updateSpeed
updateSpeed()

let width = 1200
let height = 125

for (let canvas of document.querySelectorAll('canvas')) {
  canvas.width = width
  canvas.height = height
}

audioCanvas.onclick = event => {
  let rect = audioCanvas.getBoundingClientRect()
  let x = event.clientX - rect.left
  let progress = x / width
  audio.currentTime = progress * audio.duration
}

recordButton.onclick = recordAudio

function getAudioCapabilities() {
  let constraints = navigator.mediaDevices.getSupportedConstraints()
  let { autoGainControl, echoCancellation, noiseSuppression } = constraints
  return { autoGainControl, echoCancellation, noiseSuppression }
}

async function recordAudio() {
  let audioCapabilities = getAudioCapabilities()
  console.log('audioCapabilities:', audioCapabilities)
  let stream = await navigator.mediaDevices.getUserMedia({
    audio: audioCapabilities,
  })
  let audioContext = new AudioContext({
    latencyHint: 'interactive',
  })
  let source = audioContext.createMediaStreamSource(stream)
  let analyser = audioContext.createAnalyser()
  source.connect(analyser)
  console.log('sampleRate:', audioContext.sampleRate)
  console.log('analyser:', analyser)

  /* Must be a power of 2 between 2^5 and 2^15, so one of:
     32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, and 32768. */
  analyser.fftSize = 8192 // default is 2048

  /* 0 is the loudest possible value */
  // analyser.minDecibels = -90 // default is -100
  // analyser.maxDecibels = -10 // default is -30

  /* Between 0 and 1. (0 meaning no time averaging) */
  // analyser.smoothingTimeConstant = 0.85 // default is 0.8

  let bufferLength = analyser.frequencyBinCount
  let dataArray = new Float32Array(bufferLength)

  // TODO: take reference on https://www.tensorflow.org/tutorials/audio/simple_audio and https://github.com/lvillasen/Spectrogram
  // reference: https://mdn.github.io/voice-change-o-matic-float-data/
  function tick() {
    analyser.getFloatTimeDomainData(dataArray)
    drawTimeDomain(dataArray)

    analyser.getFloatFrequencyData(dataArray)
    drawFrequency(dataArray)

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
  let volume = Math.max(Math.abs(max), Math.abs(min))

  console.log({ audioData, normalized })

  let timestamps = detectTimestamps(normalized, sampleRate)
  console.log({ timestamps })

  showMessage(audioMessage, {
    'Duration': duration.toFixed(2) + 's',
    'Sample Rate': sampleRate / 1000 + 'kHz',
    'Channel Count': channelCount,
    'Frame Length': frameLength,
    'Min': min,
    'Max': max,
    'Range': range,
    'Volume': volume,
  })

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
  let { min, max } = scanRange(audioData)
  let range = max - min
  let normalized = scaleAudioData(audioData, { min, max })
  return { min, max, range, normalized }
}

function scanRange(audioData: Float32Array) {
  let max = audioData[0]
  let min = audioData[0]
  let frameLength = audioData.length
  for (let frame = 1; frame < frameLength; frame++) {
    let value = audioData[frame]
    if (value > max) max = value
    if (value < min) min = value
  }
  return { min, max }
}

function scaleAudioData(
  audioData: Float32Array,
  options: { min: number; max: number },
) {
  let { min, max } = options
  let range = max - min
  return audioData.map(value => (value - min) / range)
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

let time_domain_min: number | null = null
let time_domain_max: number | null = null

function drawTimeDomain(dataArray: Float32Array) {
  let bufferLength = dataArray.length
  let canvas = timeDomainCanvas
  let context = timeDomainContext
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
    x += sliceWidth
  }
  context.lineTo(canvas.width, canvas.height / 2)
  context.stroke()
  let range = scanRange(dataArray)
  if (time_domain_min == null || range.min < time_domain_min) {
    time_domain_min = range.min
  }
  if (time_domain_max == null || range.max > time_domain_max) {
    time_domain_max = range.max
  }
  showMessage(timeDomainMessage, {
    Max: time_domain_max,
    Min: time_domain_min,
    Range: time_domain_max - time_domain_min,
    Length: dataArray.length,
  })
}

// e.g. -160
let frequency_min: number | null = null
// e.g. -65
let frequency_max: number | null = null

function drawFrequency(dataArray: Float32Array) {
  let sample = dataArray[0]
  if (!Number.isFinite(sample)) {
    return
  }
  let range = scanRange(dataArray)
  if (frequency_min == null || range.min < frequency_min) {
    frequency_min = range.min
  }
  if (frequency_max == null || range.max > frequency_max) {
    frequency_max = range.max
  }
  let normalized = scaleAudioData(dataArray, {
    min: frequency_min,
    max: frequency_max,
  })
  showMessage(frequencyMessage, {
    Max: frequency_max,
    Min: frequency_min,
    Range: frequency_max - frequency_min,
    Length: dataArray.length,
  })
  drawPoints(frequencyCanvas, frequencyContext, normalized, 'red')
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

function showMessage(
  element: HTMLElement,
  messages: Record<string, string | number>,
) {
  element.textContent = Object.entries(messages)
    .map(([key, value]) => `${key}: ${value.toLocaleString()}`)
    .join(', ')
}

function querySelector(selector: string) {
  let element = document.querySelector(selector)
  if (!element) {
    throw new Error(`Element with selector ${selector} not found`)
  }
  return element
}

analyzeAudio()
