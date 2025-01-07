import {
  getAudioStats,
  getAudioWithoutVolume,
  saveAudioStats,
} from './api/action'
import {
  server_origin,
  switchToLocalServer,
  switchToRemoteServer,
} from './api/utils'
import { check_admin_password_for_sync } from './utils'

let action_id = 26 // DDK (pataka)

async function local_analysis() {
  switchToLocalServer()
  let json = await getAudioWithoutVolume({
    query: {
      action_id,
    },
  })
  let n = json.filenames.length
  let i = 0
  for (let filename of json.filenames) {
    i++
    console.log(`local_analysis: ${i}/${n}`)
    switchToRemoteServer()
    let url = `${server_origin}/uploads/sample/${filename}`
    // console.log('download:', url)
    let res = await fetch(url)
    let arrayBuffer = await res.arrayBuffer()
    // console.log('downloaded:', arrayBuffer.byteLength, 'bytes')
    let audioContext = new AudioContext()
    let audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
    // console.log('decoded:', audioBuffer.duration)
    let sample_rate = audioBuffer.sampleRate
    let audioData = getAudioData(audioBuffer)
    let volume = getAudioVolume(audioData)
    switchToLocalServer()
    await saveAudioStats({
      params: { filename },
      body: { sample_rate, volume },
    })
  }
}

async function upload_to_remote() {
  await check_admin_password_for_sync()

  switchToRemoteServer()
  let json = await getAudioWithoutVolume({
    query: { action_id },
  })
  let n = json.filenames.length
  let i = 0
  for (let filename of json.filenames) {
    i++
    console.log(`upload_to_remote: ${i}/${n}`)
    switchToLocalServer()
    let { sample_rate, volume } = await getAudioStats({
      query: { filename },
    })
    if (!sample_rate || !volume) {
      console.log('skip:', filename)
      continue
    }
    switchToRemoteServer()
    await saveAudioStats({
      params: { filename },
      body: { sample_rate, volume },
    })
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

async function main() {
  await local_analysis()
  await upload_to_remote()
}

if (location.origin.includes('localhost')) {
  main().catch(e => console.error(e))
}
