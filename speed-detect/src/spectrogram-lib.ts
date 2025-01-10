import Spectrogram from 'spectrogram'

let canvas = document.querySelector('canvas')!
let context = canvas.getContext('2d')!

let input = document.querySelector('input')!

let spectrogram = new Spectrogram(canvas, {
  audio: {
    enable: true,
  },
  colors: steps => {
    return new Array(steps).fill(0).map((_, i) => {
      let value = (i / steps) * 255
      return `rgb(${value}, ${value}, ${value})`
    })
  },
})

async function init() {
  let file = input.files?.[0]
  if (!file) return

  let arrayBuffer = await file.arrayBuffer()

  let audioContext = new AudioContext({ latencyHint: 'interactive' })
  let audioBuffer = await audioContext.decodeAudioData(arrayBuffer)

  if (audioBuffer.numberOfChannels !== 1) {
    throw new Error('Audio buffer must have 1 channel')
  }

  spectrogram.connectSource(audioBuffer, audioContext)
  spectrogram.start()
}
input.onchange = init

init()
