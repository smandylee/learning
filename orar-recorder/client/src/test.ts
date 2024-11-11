import { getAvailableVideoSizes } from './camera'

async function testSize() {
  let step = 100
  await testIterate(step, step)
  testText.textContent = 'done.'

  function log(...args: (string | number)[]) {
    console.log(...args)
    testText.textContent = args.join(' ')
  }

  async function testIterate(width: number, height: number) {
    try {
      let size = await testSize(width, height)
      log(`success: ${width}x${height} -> ${size.width}x${size.height}`)
      if (size.width > width) {
        width = size.width
      }
      if (size.height > height) {
        height = size.height
      }
      let area = size.width * size.height
      let largestArea = availableSizes[0]?.area || 0
      if (area > largestArea) {
        availableSizes.push({ width: size.width, height: size.height, area })
        availableSizes.sort((a, b) => b.area - a.area)
        availableSizesText.textContent = `available sizes: ${availableSizes
          .map(s => `${s.width}x${s.height}`)
          .join(', ')}`
      }
    } catch (error) {
      log(`failed: ${width}x${height}`)
      return
    }
    await testIterate(width + step, height)
    await testIterate(width, height + step)
  }

  async function testSize(width: number, height: number) {
    let stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'environment',
        width: { min: width },
        height: { min: height },
      },
    })
    let video = document.createElement('video')
    video.srcObject = stream
    video.play()
    let size = await new Promise<{ width: number; height: number }>(resolve => {
      video.onloadedmetadata = () => {
        resolve({ width: video.videoWidth, height: video.videoHeight })
      }
    })
    video.srcObject = null
    stream.getTracks().forEach(track => {
      track.stop()
      stream.removeTrack(track)
    })
    if (size.width < width || size.height < height) {
      log(`failed: ${width}x${height} -> ${size.width}x${size.height}`)
      throw new Error('size not supported')
    }
    return size
  }
}

let testButton = document.createElement('button')
testButton.onclick = () => testSize()
document.body.appendChild(testButton)
setButtonText(testButton, 'Test Size')

let availableSizes: { width: number; height: number; area: number }[] = []

let availableSizesText = document.createElement('p')
document.body.appendChild(availableSizesText)

let testText = document.createElement('p')
document.body.appendChild(testText)

Object.assign(window, {
  testSize,
  getAvailableVideoSizes,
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
