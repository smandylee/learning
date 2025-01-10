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

  let frameSize = 2048
  let hopSize = frameSize / 2
  let frameCount = Math.floor((audioData.length - frameSize) / hopSize) + 1
  let frequencyBinCount = frameSize / 2

  let hammingWindow = tf.signal.hammingWindow(frameSize)

  let spectrogramData: number[][] = []

  canvas.width = frameCount
  canvas.height = frequencyBinCount

  let imageData = context.createImageData(frameCount, frequencyBinCount)
  let interval = setInterval(draw)
  for (let frame = 0; frame < frameCount; frame++) {
    let start = frame * hopSize
    let end = start + frameSize
    let frameBuffer = audioData.slice(start, end)

    let logMagnitude = tf.tidy(() => {
      let windowedFrame = tf.mul(tf.tensor1d(frameBuffer), hammingWindow)

      let complexFrame = tf.complex(windowedFrame, tf.zerosLike(windowedFrame))

      let fft = tf.spectral.fft(complexFrame)
      let magnitude = tf.abs(fft).slice([0], [frameSize / 2])

      let logMagnitude = tf.log1p(magnitude)

      return logMagnitude
    })

    spectrogramData.push((await logMagnitude.array()) as number[])
    logMagnitude.dispose()

    let x = frame
    for (let freq = 0; freq < frequencyBinCount; freq++) {
      let y = frequencyBinCount - freq
      let value = spectrogramData[frame][freq] / Math.log1p(255)
      let color = Math.floor(value * 255)
      let index = (y * canvas.width + x) * 4
      imageData.data[index] = color
      imageData.data[index + 1] = color
      imageData.data[index + 2] = color
      imageData.data[index + 3] = 255
    }
  }

  function draw() {
    context.putImageData(imageData, 0, 0)
  }
  draw()
  clearInterval(interval)

  // for (let frame = 0; frame < frameCount; frame++) {
  //   let x = frame
  //   for (let freq = 0; freq < frequencyBinCount; freq++) {
  //     let y = frequencyBinCount - freq
  //     let value = spectrogramData[frame][freq] / Math.log1p(255)
  //     let color = Math.floor(value * 255)
  //     let index = (y * canvas.width + x) * 4
  //     imageData.data[index] = color
  //     imageData.data[index + 1] = color
  //     imageData.data[index + 2] = color
  //     imageData.data[index + 3] = 255
  //   }
  // }

  // context.putImageData(imageData, 0, 0)
}
input.onchange = init

init()
