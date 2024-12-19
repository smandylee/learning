import { measureAvailableVideoSizes } from '../src/camera-size'

async function testSize() {
  testText.textContent = 'testing....'
  const facingMode = 'environment'
  let sizes = await measureAvailableVideoSizes({
    facingMode,
    onSize(size) {
      availableSizes.push(size)
      availableSizesText.textContent = `available sizes: ${availableSizes
        .map(s => `${s.width}x${s.height}`)
        .join(', ')}`
    },
    onTest(size) {
      testText.textContent = `testing: ${size.width}x${size.height}`
    },
  })
  testText.textContent = 'done.'
  sizes.sort((a, b) => b.area - a.area)
  let maxSize = sizes[0]
  let testSize = { width: sizes[1].width, height: sizes[1].height + 10 }
  testText.textContent = `max size: ${maxSize.width}x${maxSize.height}, test size: ${testSize.width}x${testSize.height}`
  let stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode,
      width: { min: testSize.width },
      height: { min: testSize.height },
    },
    audio: true,
  })
  let video = document.createElement('video')
  video.srcObject = stream
  document.body.appendChild(video)
  video.style.maxWidth = '100%'
  video.style.maxHeight = '100dvh'
  video.muted = true
  video.playsInline = true
  video.controls = true
  video.onloadedmetadata = () => {
    alert(`${video.videoWidth}x${video.videoHeight}`)
  }
  video.onerror = error => alert(String(error))
  video.play()
}

let testButton = document.createElement('button')
testButton.onclick = () => testSize().catch(error => alert(String(error)))
document.body.appendChild(testButton)
setButtonText(testButton, 'Test Size')

let availableSizes: { width: number; height: number; area: number }[] = []

let availableSizesText = document.createElement('p')
document.body.appendChild(availableSizesText)

let testText = document.createElement('p')
document.body.appendChild(testText)

Object.assign(window, {
  testSize,
  measureAvailableVideoSizes,
})

function setButtonText(button: HTMLButtonElement, text: string) {
  button.textContent = text
  patchButton(button)
}

function patchButton(button: HTMLButtonElement) {
  let span = document.createElement('span')
  span.innerText = button.innerText.trim()
  button.textContent = ''
  button.appendChild(span)
  span.style.display = 'inline-block'
  span.style.fontSize = '1rem'
  span.style.padding = '0.5rem 0.75rem'
  button.style.padding = '0'
}
