export let name = 'spectrogram-offline'

let canvas = document.querySelector('canvas')!
let context = canvas.getContext('2d')!

let input = document.querySelector('input')!

async function init() {
  let file = input.files?.[0]
  if (!file) return

  let arrayBuffer = await file.arrayBuffer()

  let audioContext = new AudioContext({ latencyHint: 'playback' })
  let audioBuffer = await audioContext.decodeAudioData(arrayBuffer)

  let audioData = audioBuffer.getChannelData(0)

  let offlineContext = new OfflineAudioContext(
    audioBuffer.numberOfChannels,
    audioBuffer.length,
    audioBuffer.sampleRate,
  )

  let source = new AudioBufferSourceNode(offlineContext, {
    buffer: audioBuffer,
  })

  let analyser = offlineContext.createAnalyser()
  analyser.fftSize = 2048
  analyser.minDecibels = -180
  analyser.maxDecibels = -0

  let frequencyBinCount = analyser.frequencyBinCount

  source.connect(analyser)
  analyser.connect(offlineContext.destination)
  source.start(0)

  let offlineBuffer = await offlineContext.startRendering()

  console.log({ offlineBuffer })

  let frameCount = Math.ceil(audioData.length / frequencyBinCount)

  canvas.width = frameCount
  canvas.height = frequencyBinCount

  for (let frame = 0; frame < frameCount; frame++) {
    let startSample = frame * analyser.fftSize
    let endSample = startSample + analyser.fftSize
    let frameBuffer = audioData.slice(startSample, endSample)

    let tempBuffer = offlineContext.createBuffer(
      1,
      frameBuffer.length,
      audioBuffer.sampleRate,
    )
    tempBuffer.copyToChannel(frameBuffer, 0)

    let tempSource = new AudioBufferSourceNode(offlineContext, {
      buffer: tempBuffer,
    })

    let tempAnalyser = offlineContext.createAnalyser()
    tempAnalyser.fftSize = analyser.fftSize
    tempAnalyser.minDecibels = analyser.minDecibels
    tempAnalyser.maxDecibels = analyser.maxDecibels

    let tempFrequencyData = new Uint8Array(frequencyBinCount)

    tempSource.connect(tempAnalyser)
    tempAnalyser.connect(offlineContext.destination)
    tempSource.start(0)

    tempAnalyser.getByteFrequencyData(tempFrequencyData)

    let x = (frame / frameCount) * canvas.width
    let width = canvas.width / frameCount

    for (let i = 0; i < frequencyBinCount; i++) {
      let y = ((frequencyBinCount - i) / frequencyBinCount) * canvas.height
      let height = canvas.height / frequencyBinCount

      let value = tempFrequencyData[i]

      let red = value
      let green = value
      let blue = value
      let color = `rgb(${red},${green},${blue})`

      context.fillStyle = color
      context.fillRect(x, y, width, height)
    }
  }
}

input.onchange = init

init()
