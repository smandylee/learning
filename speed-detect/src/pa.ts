import {
  button,
  canvas as canvasProxy,
  div,
  fragment,
  p,
  span,
  text,
} from 'dom-proxy'
import { confettiConfig, fireConfetti, fireEmoji, fireStar } from './confetti'

confettiConfig.rate = 0.1

const levels = [
  [1.8, fireStar] as const,
  [1.0, fireEmoji] as const,
  [0.4, fireConfetti] as const,
]

let threshold = levels[levels.length - 1][0]

let canvas = canvasProxy({
  height: 100,
  style: {
    margin: '1rem',
    width: 'calc(100vw - 3rem)',
  },
})
let context = canvas.node.getContext('2d')!

let startButton = button(['Start'])
let stopButton = button(['Stop'])
let restartButton = button(['Restart'])

let maxText = text('0')
let stateText = text('Idle')
let mouseValue = text('-')
let timesText = text('0')

export function getAudioCapabilities() {
  let constraints = navigator.mediaDevices.getSupportedConstraints()
  let { autoGainControl, echoCancellation, noiseSuppression } = constraints
  return { autoGainControl, echoCancellation, noiseSuppression }
}

let history: number[] = []

function drawHistory() {
  let max = Math.max(...history)
  maxText.textContent = max.toFixed(2)
  context.clearRect(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < history.length; i++) {
    let value = history[i]
    let left = (i / history.length) * canvas.width
    let height = (value / max) * canvas.height
    let width = canvas.width / history.length
    let bottom = canvas.height
    let top = bottom - height
    context.fillStyle = 'red'
    context.fillRect(left, top, width, height)
  }
}

let currentMax = 0

startButton.onclick = async function startRecord() {
  let audioCapabilities = getAudioCapabilities()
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

  analyser.fftSize = 8192 // default is 2048

  let bufferLength = analyser.frequencyBinCount
  let dataArray = new Float32Array(bufferLength)

  function tick() {
    analyser.getFloatTimeDomainData(dataArray)

    let min = Math.min(...dataArray)
    let max = Math.max(...dataArray)
    let range = max - min
    currentMax = Math.max(currentMax, range)

    history.push(range)
    drawHistory()

    let newState = range > threshold ? 'Active' : 'Idle'
    let oldState = stateText.textContent
    if (newState !== oldState) {
      stateText.textContent = newState
    }
    if (oldState === 'Active' && newState === 'Idle') {
      increment(currentMax)
      currentMax = 0
    }

    timer = requestAnimationFrame(tick)
  }
  let timer = requestAnimationFrame(tick)

  stopButton.onclick = () => {
    cancelAnimationFrame(timer)
    stream.getTracks().forEach(track => {
      track.stop()
      stream.removeTrack(track)
    })
    restartButton.onclick = startButton.onclick
  }

  restartButton.onclick = () => {
    history.length = 0
    document.querySelectorAll('.pop-cell.active').forEach(cell => {
      cell.classList.remove('active')
      cell.classList.add('idle')
    })
    timesText.textContent = '0'
    cancelAnimationFrame(timer)
    timer = requestAnimationFrame(tick)
  }
}

function increment(range: number) {
  console.log('increment:', range)
  ;(timesText.textContent as any)++

  let cell = document.querySelector('.pop-cell.idle')
  if (cell) {
    cell.classList.remove('idle')
    cell.classList.add('active')
  }

  for (let [threshold, fire] of levels) {
    if (range >= threshold) {
      fire()
      return
    }
  }
}

canvas.onmousemove = event => {
  let rect = canvas.getBoundingClientRect()
  let height = rect.bottom - event.clientY
  let value = (height / canvas.height) * +maxText.textContent!
  mouseValue.textContent = value.toFixed(2)
}

let columns = 5
let rows = 5
let cells: HTMLElement[] = []
for (let i = 0; i < columns * rows; i++) {
  cells.push(div({ className: 'pop-cell idle' }))
}

document.body.appendChild(
  fragment([
    div({ className: 'buttons' }, [startButton, stopButton, restartButton]),
    div({ className: 'canvas-container' }, [canvas]),
    div({ className: 'pop-paper' }, cells),
    p(['Max: ', maxText]),
    p(['State: ', stateText]),
    p(['Mouse Value: ', mouseValue]),
    p(['Times: ', timesText]),
    div(
      { className: 'level--list' },
      levels.map(([threshold], index) =>
        div({ className: 'level-item' }, [
          `Level ${levels.length - index}: ${threshold}`,
        ]),
      ),
    ),
  ]),
)

function calcCanvasSize() {
  let rect = canvas.getBoundingClientRect()
  canvas.width = rect.width
  drawHistory()
}
window.addEventListener('resize', calcCanvasSize)
calcCanvasSize()
