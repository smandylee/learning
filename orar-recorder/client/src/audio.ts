import * as tf from '@tensorflow/tfjs'

export async function loadFile(file: File) {
  let arrayBuffer = await file.arrayBuffer()
  return arrayBuffer
}

export async function loadUrl(url: string) {
  let res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Failed to load file from ${url}, status: ${res.status}`)
  }
  let arrayBuffer = await res.arrayBuffer()
  return arrayBuffer
}

export async function decodeAudio(
  arrayBuffer: ArrayBuffer,
  sampleRate?: number,
) {
  let audioContext = new AudioContext({ latencyHint: 'playback', sampleRate })
  let audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
  return audioBuffer
}

export function getMonoAudioData(audioBuffer: AudioBuffer) {
  let audioData = audioBuffer.getChannelData(0)
  let channels = audioBuffer.numberOfChannels
  if (channels == 1) {
    return audioData
  }
  for (let c = 1; c < channels; c++) {
    let channelData = audioBuffer.getChannelData(c)
    for (let i = 0; i < audioData.length; i++) {
      audioData[i] += channelData[i]
    }
  }
  for (let i = 0; i < audioData.length; i++) {
    audioData[i] /= channels
  }
  return audioData
}

export function getSpectrogramData(
  audioData: Float32Array,
  windowSize: number,
) {
  let stride = windowSize / 2
  let frameCount = Math.floor((audioData.length - windowSize) / stride) + 1
  let frequencyBinCount = windowSize / 2

  let spectrogramData: number[][] = []

  tf.tidy(() => {
    let hammingWindow = tf.signal.hammingWindow(windowSize)
    for (let frame = 0; frame < frameCount; frame++) {
      let start = frame * stride
      let end = start + windowSize
      let frameBuffer = audioData.slice(start, end)

      let windowedFrame = tf.mul(tf.tensor1d(frameBuffer), hammingWindow)

      let complexFrame = tf.complex(windowedFrame, tf.zerosLike(windowedFrame))

      let fft = tf.spectral.fft(complexFrame)

      let magnitude = tf.abs(fft).slice([0], [windowSize / 2])

      let logMagnitude = tf.log1p(magnitude)

      spectrogramData.push(logMagnitude.arraySync() as number[])
    }
  })

  return spectrogramData
}

export function drawSpectrogram(inputs: {
  audioData: Float32Array
  windowSize: number
  hopSize: number
  maxFrequency: number
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  abortSignal?: AbortSignal
}) {
  let {
    audioData,
    windowSize,
    hopSize,
    maxFrequency,
    canvas,
    context,
    abortSignal,
  } = inputs

  let frameCount = Math.floor((audioData.length - windowSize) / hopSize) + 1
  let frequencyBinCount = windowSize / 2

  if (maxFrequency > frequencyBinCount) {
    throw new Error(
      `maxFrequency (${maxFrequency}) must be less than frequencyBinCount (${frequencyBinCount})`,
    )
  }

  canvas.width = frameCount
  canvas.height = maxFrequency

  let imageData = context.createImageData(frameCount, maxFrequency)

  let hammingWindow = tf.signal.hammingWindow(windowSize)
  let timer = setInterval(draw)

  async function loadSpectrogram() {
    for (let x = 0; x < frameCount && !abortSignal?.aborted; x++) {
      let frame = Math.floor((x / canvas.width) * frameCount)
      let start = frame * hopSize
      let end = start + windowSize
      let frameBuffer = audioData.slice(start, end)

      let windowedFrame = tf.mul(tf.tensor1d(frameBuffer), hammingWindow)

      let logMagnitude = tf.tidy(() => {
        let complexFrame = tf.complex(
          windowedFrame,
          tf.zerosLike(windowedFrame),
        )

        let fft = tf.spectral.fft(complexFrame)

        let magnitude = tf.abs(fft.slice([0], [windowSize / 2]))

        let logMagnitude = tf.div(tf.log1p(magnitude), log_255)

        return logMagnitude
      })

      let values = (await logMagnitude.data()) as Float32Array
      logMagnitude.dispose()

      for (let freq = 0; freq < maxFrequency; freq++) {
        let y = maxFrequency - freq - 1
        let mag = values[freq]
        let color = Math.floor(mag * 255)
        let index = (y * canvas.width + x) * 4
        imageData.data[index] = color
        imageData.data[index + 1] = color
        imageData.data[index + 2] = color
        imageData.data[index + 3] = 255
      }
    }
  }

  let promise = loadSpectrogram()

  clearInterval(timer)

  function draw() {
    context.putImageData(imageData, 0, 0)
  }

  draw()

  return { draw, imageData, promise }
}

const log_255 = Math.log1p(255)

export function getAudioProfile(
  mode: 'high-precision' | 'medium-precision' | 'low-precision',
) {
  let k = 1000
  if (mode === 'high-precision') {
    return {
      sampleRate: 44.1 * k,
      windowSize: 8192,
      hopSize: 512,
      maxFrequency: 1000,
    }
  }
  if (mode === 'medium-precision') {
    return {
      sampleRate: 32 * k,
      windowSize: 4096,
      hopSize: 512,
      maxFrequency: 1000,
    }
  }
  if (mode === 'low-precision') {
    return {
      sampleRate: 16 * k,
      windowSize: 2048,
      hopSize: 256,
      maxFrequency: 1024,
    }
  }
  throw new Error(`Unsupported mode: ${mode}`)
}

function downSampleTimeDomainData(inputs: {
  audioData: Float32Array
  windowSize: number
  hopSize: number
}) {
  let { audioData, windowSize, hopSize } = inputs

  let n = audioData.length
  let preprocessedAudioData = new Float32Array(n)

  let radius = Math.floor(windowSize / 2)
  for (let i = 0; i < n; i += hopSize) {
    let total = 0
    let start = Math.max(0, Math.round(i - radius * 0.5))
    let end = Math.min(n, Math.round(i + radius * 0.5))
    for (let i = start; i < end; i++) {
      let value = Math.abs(audioData[i])
      total += value
    }
    let count = end - start
    let average = total / count
    preprocessedAudioData[i] = average
  }
  return preprocessedAudioData
}

/**
 * input is time domain audio data
 * - absolute the value
 * - normalize the value to 0-1
 * - clip the value at 0.9 * maxValue
 */
function preprocessTimeDomainData(audioData: Float32Array) {
  let n = audioData.length
  let preprocessedAudioData = new Float32Array(n)
  let derivative = new Float32Array(n)

  // find max absolute value
  let maxValue = 0
  for (let i = 0; i < n; i++) {
    let value = Math.abs(audioData[i])
    if (value > maxValue) {
      maxValue = value
    }
  }
  maxValue *= 0.9

  let totalValue = 0
  let totalDerivative = 0
  let maxDerivative = 0

  for (let i = 0; i < n; i++) {
    let value = Math.abs(audioData[i])
    // clip the value at 0.9 * maxValue
    if (value > maxValue) {
      value = maxValue
    }
    // normalize to 0-1
    value = value / maxValue
    totalValue += value
    preprocessedAudioData[i] = value

    // calculate the delta change in value
    let delta = 0
    if (i > 0) {
      delta = preprocessedAudioData[i] - preprocessedAudioData[i - 1]
    }
    if (Math.abs(delta) > maxDerivative) {
      maxDerivative = Math.abs(delta)
    }
    totalDerivative += Math.abs(delta)
    derivative[i] = delta
  }

  let averageValue = totalValue / n
  let averageDerivative = totalDerivative / n
  return {
    preprocessedAudioData,
    derivative,
    maxValue,
    averageValue,
    maxDerivative,
    averageDerivative,
  }
}

type AudioSegment = {
  start: number
  end: number
  maxValue: number
  maxDerivative: number
}

// sampling with sliding window
export function detectArticulation(inputs: {
  preprocessedAudioData: Float32Array
  derivative: Float32Array
  windowSize: number
  hopSize: number
  minFrames: number
}) {
  let { preprocessedAudioData, derivative, windowSize, hopSize, minFrames } =
    inputs

  return multiScan()

  function multiScan() {
    let lastScanResult = singleScan({
      start: 0,
      end: preprocessedAudioData.length,
    })
    let combinedSegments = lastScanResult.combinedSegments
    // for (let i = 0; i < combinedSegments.length; i++) {
    //   let segment = combinedSegments[i]
    //   let newScanResult = singleScan({
    //     start: segment.start,
    //     end: segment.end,
    //   })
    //   if (newScanResult.combinedSegments.length > 1) {
    //     // further break down
    //     combinedSegments.splice(i, 1, ...newScanResult.combinedSegments)
    //   }
    // }
    combinedSegments = removeShortSegments(combinedSegments)
    shiftSegments(combinedSegments)
    console.log(lastScanResult)
    return lastScanResult
  }

  // scan the segment once, may produce segment with multiple articulations
  function singleScan(options: { start: number; end: number }) {
    let { segments, averageValue } = segmentBySlidingWindow({
      start: options.start,
      end: options.end,
    })
    let upperThresholdValue = averageValue * 2
    let lowerThresholdValue = averageValue / 2
    let valueThreshold = lowerThresholdValue
    let derivativeThreshold = 0.05
    let combinedSegments = combineContinuousSegments(
      segments,
      valueThreshold,
      derivativeThreshold,
    )
    combinedSegments = removeQuietSegments(combinedSegments, valueThreshold)
    mergeNearBySegments(combinedSegments)
    for (let segment of combinedSegments) {
      if (preprocessedAudioData[segment.start] == undefined) {
        debugger
      }
    }
    return { segments, combinedSegments }
  }

  // scan with sliding window
  function segmentBySlidingWindow(options: { start: number; end: number }) {
    let { start, end } = options

    let frameCount = end - start
    let segmentCount = Math.floor((frameCount - windowSize) / hopSize) + 1

    let totalValue = 0
    let totalDerivative = 0
    let segments = new Array<AudioSegment>(segmentCount)
    for (let i = 0; i < segmentCount; i++) {
      let start = options.start + i * hopSize
      if (!Number.isInteger(start)) {
        debugger
      }
      let end = start + windowSize

      let maxValue = 0
      let maxDerivative = 0
      for (let i = start; i < end; i++) {
        let value = preprocessedAudioData[i]
        let delta = Math.abs(derivative[i])
        if (delta > maxDerivative) {
          maxDerivative = delta
        }
        if (value > maxValue) {
          maxValue = value
        }
        totalValue += value
        totalDerivative += maxDerivative
      }
      segments[i] = { start, end, maxValue, maxDerivative }
    }

    let averageValue = totalValue / frameCount
    let averageDerivative = totalDerivative / frameCount

    return { segments, averageValue, averageDerivative }
  }

  // combine continuous segments with threshold
  function combineContinuousSegments(
    segments: AudioSegment[],
    valueThreshold: number,
    derivativeThreshold: number,
  ) {
    let combinedSegments: AudioSegment[] = []
    let lastSegment: AudioSegment = { ...segments[0] }
    combinedSegments.push(lastSegment)
    for (let segment of segments) {
      let lastSegmentActive =
        lastSegment.maxValue > valueThreshold ||
        lastSegment.maxDerivative > derivativeThreshold
      let thisSegmentActive =
        segment.maxValue > valueThreshold ||
        segment.maxDerivative > derivativeThreshold
      if (lastSegmentActive == thisSegmentActive) {
        lastSegment.end = segment.end
        lastSegment.maxValue = Math.max(lastSegment.maxValue, segment.maxValue)
        lastSegment.maxDerivative = Math.max(
          lastSegment.maxDerivative,
          segment.maxDerivative,
        )
      } else {
        lastSegment = { ...segment }
        combinedSegments.push(lastSegment)
      }
    }
    return combinedSegments
  }

  // remove segments being too quiet
  function removeQuietSegments(
    combinedSegments: AudioSegment[],
    threshold: number,
  ) {
    return combinedSegments.filter(segment => segment.maxValue > threshold)
  }

  // merge nearby segments
  function mergeNearBySegments(combinedSegments: AudioSegment[]) {
    let gapThreshold = minFrames
    for (;;) {
      let pairs = []
      for (let i = 1; i < combinedSegments.length; i++) {
        let lastSegment = combinedSegments[i - 1]
        let thisSegment = combinedSegments[i]

        let gap = thisSegment.start - lastSegment.end
        if (gap >= gapThreshold) continue

        let lastDuration = lastSegment.end - lastSegment.start
        let thisDuration = thisSegment.end - thisSegment.start

        let lastShort = lastDuration < minFrames
        let thisShort = thisDuration < minFrames

        let lastLong = !lastShort
        let thisLong = !thisShort

        if (lastLong && thisLong) continue

        if (lastLong && thisShort) continue

        pairs.push({ gap, index: i })
      }
      if (pairs.length == 0) break
      pairs.sort((a, b) => a.gap - b.gap)
      let { index } = pairs[0]
      let lastSegment = combinedSegments[index - 1]
      let thisSegment = combinedSegments[index]
      lastSegment.end = thisSegment.end
      lastSegment.maxValue = Math.max(
        lastSegment.maxValue,
        thisSegment.maxValue,
      )
      combinedSegments.splice(index, 1)
    }
  }

  function expandToLastSegment() {}

  // remove segments that are too short
  function removeShortSegments(combinedSegments: AudioSegment[]) {
    return combinedSegments.filter(
      segment => segment.end - segment.start > minFrames,
    )
  }

  // adjust to start with some buffer, and stop after peak
  function shiftSegments(combinedSegments: AudioSegment[]) {
    for (let segment of combinedSegments) {
      let duration = segment.end - segment.start
      let total = 0
      let acc = 0
      for (let i = segment.start; i < segment.end; i++) {
        let value = preprocessedAudioData[i]
        acc += i * value
        total += value
      }
      let centerOfMass = acc / total

      let startDuration = centerOfMass - segment.start
      let endDuration = segment.end - centerOfMass

      startDuration *= 1.1
      endDuration *= 0.2

      // startDuration = 10
      // endDuration = 10

      segment.start = clip(centerOfMass - startDuration)
      segment.end = clip(centerOfMass + endDuration)
    }
  }

  function clip(value: number) {
    value = Math.round(value)
    if (value < 0) return 0
    return Math.min(preprocessedAudioData.length, value)
  }
}

export function analysisDDKByTimeDomain(inputs: {
  audioData: Float32Array
  windowSize: number
  hopSize: number
  minFrames: number
}) {
  let { audioData, windowSize, hopSize, minFrames } = inputs

  let {
    preprocessedAudioData,
    derivative,
    maxValue,
    averageValue,
    maxDerivative,
    averageDerivative,
  } = preprocessTimeDomainData(audioData)

  let upperThresholdValue = averageValue * 2
  let lowerThresholdValue = averageValue / 2

  let { segments, combinedSegments } = detectArticulation({
    preprocessedAudioData,
    derivative,
    windowSize,
    hopSize,
    minFrames,
  })

  return {
    preprocessedAudioData,
    derivative,
    averageDerivative,
    maxValue,
    averageValue,
    maxDerivative,
    upperThresholdValue,
    lowerThresholdValue,
    segments,
    combinedSegments,
  }
}
