/* user facing */
/* samsung galaxy S23 Ultra */
let androidUserFacing = [
  { width: 480, height: 640 }, // default
  { width: 720, height: 960 },
  { width: 1088, height: 1088 },
  { width: 1440, height: 1920 },
  { width: 2736, height: 2736 },
  { width: 3000, height: 4000 }, // max
]
/* nothing phone (android) */
let androidUserFacing_2 = [
  { width: 480, height: 640 }, // default
  { width: 720, height: 720 },
  { width: 1080, height: 1080 },
  { width: 1440, height: 1920 },
  { width: 1944, height: 2592 },
  { width: 3072, height: 3072 },
  { width: 3072, height: 4080 }, // max
]
let androidEnvironment = [
  { width: 480, height: 640 }, // default
  { width: 720, height: 960 },
  { width: 1088, height: 1088 },
  { width: 1440, height: 1920 },
  { width: 2992, height: 2992 },
  { width: 3060, height: 4080 }, // max
]
/* ios width/height is reversed, it's like rotated 90 degrees */
let iosUserFacing = [
  { width: 480, height: 640 }, // default
  { width: 3088, height: 2320 }, // max
]
let iosEnvironment = [
  { width: 480, height: 640 }, // default
  { width: 4032, height: 3024 }, // max
]

// both android and ios are using 4:3
// but laptop is using 16:9

async function main_2() {
  let video = document.createElement('video')
  video.style.maxWidth = '100%'
  document.body.appendChild(video)

  let facingMode: FacingMode = 'environment'

  let result = await getVideoStream(video, {
    facingMode,
    /* for mobile device */
    minWidth: 1440,
    minHeight: 1920,
  }).catch(() =>
    getVideoStream(video, {
      facingMode: facingMode,
      /* for laptop */
      minWidth: 1920,
      minHeight: 1080,
    }),
  )

  addLine(`result: ${JSON.stringify(result, null, 2)}`)
}

async function main_1() {
  let video = document.createElement('video')
  video.style.maxWidth = '100%'
  document.body.appendChild(video)

  let facingMode = 'user'

  let stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode,
      // width: { min: 4032 },
      // height: { min: 3024 },
      // width: { min: 480 },
      // height: { min: 640 },
      // width: 160,
      // height: 160,
      // width: { min: 160 },
      // height: { min: 160 },
      // width: { exact: 160 },
      // height: { exact: 160 },
      // width: { ideal: 160 },
      // height: { ideal: 160 },
      // width: { min: 640 },
      // height: { min: 480 },
    },
  })
  var size = await waitStream(stream, video)
  addLine(
    `video.width: ${size.width}, video.height: ${size.height}, settings.facingMode: ${size.facingMode}`,
  )
  let track = stream.getVideoTracks()[0]

  let capabilities = track.getCapabilities()
  console.log({ capabilities })
  addLine(`capabilities: ${JSON.stringify(capabilities, null, 2)}`)

  let constraints = track.getConstraints()
  console.log({ constraints })
  addLine(`constraints: ${JSON.stringify(constraints, null, 2)}`)

  let settings = track.getSettings()
  console.log({ settings })
  addLine(`settings: ${JSON.stringify(settings, null, 2)}`)

  window.onclick = async () => {
    stopStream(stream, video)
    stream = await navigator.mediaDevices
      .getUserMedia({
        video: {
          width: { min: size.width },
          height: { min: size.height + 1 },
          facingMode,
        },
      })
      .catch(() =>
        navigator.mediaDevices.getUserMedia({
          video: {
            width: { min: size.width + 1 },
            height: { min: size.height },
            facingMode,
          },
        }),
      )
    size = await waitStream(stream, video)
    addLine(
      `video.width: ${size.width}, video.height: ${size.height}, settings.facingMode: ${size.facingMode}`,
    )
  }
}

main_1().catch(e => {
  console.error(e)
  addLine(`error: ${e}`)
})

function addLine(line: string) {
  let p = document.createElement('p')
  p.textContent = line
  p.style.whiteSpace = 'pre-wrap'
  document.body.prepend(p)
}

type FacingMode = 'user' | 'environment'

async function getVideoStream(
  video: HTMLVideoElement,
  constraints: {
    facingMode: FacingMode
    minWidth: number
    minHeight: number
  },
) {
  // auto close previous stream to release resource
  if (video.srcObject instanceof MediaStream) {
    stopStream(video.srcObject, video)
  }

  // request with given size
  let stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: constraints.facingMode,
      width: { min: constraints.minWidth },
      height: { min: constraints.minHeight },
    },
    audio: true,
  })
  let result = await waitStream(stream, video)

  function isSwapped() {
    if (
      result.width != constraints.minWidth &&
      result.height != constraints.minHeight &&
      result.width == constraints.minHeight &&
      result.height == constraints.minWidth
    ) {
      // swapped on android
      return true
    }
    let expectSquare = constraints.minWidth == constraints.minHeight
    let gotSquare = result.width == result.height
    if (expectSquare != gotSquare) {
      // swapped on ios
      return true
    }
    // not swapped on laptop
    return false
  }

  // detect dimension swap in video stream

  let swapped = isSwapped()
  if (swapped) {
    stopStream(stream, video)
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: constraints.facingMode,
        // swap dimension for mobile device
        width: { min: constraints.minHeight },
        height: { min: constraints.minWidth },
      },
      audio: true,
    })
    result = await waitStream(stream, video)
  }

  return {
    ...result,
    swapped,
    stream,
  }
}

async function waitStream(stream: MediaStream, video: HTMLVideoElement) {
  await new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve
    video.onerror = reject
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    video.play()
  })
  return {
    width: video.videoWidth,
    height: video.videoHeight,
    facingMode: stream.getVideoTracks()[0].getSettings().facingMode,
  }
}

function stopStream(stream: MediaStream, video: HTMLVideoElement) {
  video.srcObject = null
  stream.getTracks().forEach(track => {
    track.stop()
    stream.removeTrack(track)
  })
}
