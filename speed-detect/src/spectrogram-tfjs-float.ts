import * as tf from '@tensorflow/tfjs'

let canvas = document.querySelector('canvas')!
let context = canvas.getContext('2d')!

let input = document.querySelector('input')!

async function init() {
  let file = input.files?.[0]
  if (!file) return

  let arrayBuffer = await file.arrayBuffer()

  let audioContext = new AudioContext({ latencyHint: 'playback' })
  let audioBuffer = await audioContext.decodeAudioData(arrayBuffer)

  if (audioBuffer.numberOfChannels !== 1) {
    throw new Error('Audio buffer must have 1 channel')
  }

  let audioData = audioBuffer.getChannelData(0)

  let frameSize = 1024
  let hopSize = frameSize / 2
  let frameCount = Math.floor((audioData.length - frameSize) / hopSize) + 1
  let frequencyBinCount = frameSize / 2

  let hammingWindow = tf.signal.hammingWindow(frameSize)

  let spectrogramData: number[][] = []

  for (let frame = 0; frame < frameCount; frame++) {
    let start = frame * hopSize
    let end = start + frameSize
    let frameBuffer = audioData.slice(start, end)

    let windowedFrame = tf.mul(tf.tensor1d(frameBuffer), hammingWindow)

    let complexFrame = tf.complex(windowedFrame, tf.zerosLike(windowedFrame))

    let fft = tf.spectral.fft(complexFrame)
    let magnitude = tf.abs(fft).slice([0], [frameSize / 2])

    let logMagnitude = tf.log1p(magnitude)

    spectrogramData.push((await logMagnitude.array()) as number[])
  }

  let min = Math.min(...spectrogramData.flat())
  let max = Math.max(...spectrogramData.flat())
  let range = max - min

  let normalizedSpectrogramData = spectrogramData.map(frame =>
    frame.map(value => (value - min) / range),
  )

  canvas.width = frameCount
  canvas.height = frequencyBinCount

  let imageData = context.createImageData(frameCount, frequencyBinCount)

  for (let frame = 0; frame < frameCount; frame++) {
    let x = frame
    for (let freq = 0; freq < frequencyBinCount; freq++) {
      let y = frequencyBinCount - freq - 1
      let value = normalizedSpectrogramData[frame][freq]
      let color = Math.floor(value * 255)
      let index = (y * canvas.width + x) * 4
      imageData.data[index] = color
      imageData.data[index + 1] = color
      imageData.data[index + 2] = color
      imageData.data[index + 3] = 255
    }
  }

  context.putImageData(imageData, 0, 0)
}
input.onchange = init

init()
