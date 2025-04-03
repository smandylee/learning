export type FacingMode = 'user' | 'environment'

// both android and ios are using 4:3
let mobileSize = { width: 1440, height: 1920 }

// laptop is using 16:9
let laptopSize = { width: 1920, height: 1080 }

export async function getVideoStream(
  video: HTMLVideoElement,
  facingMode: FacingMode,
) {
  // try mobile resolution
  let p = getVideoStreamWithSize(video, facingMode, mobileSize)

  // fallback to laptop resolution
  p = p.catch(() => getVideoStreamWithSize(video, facingMode, laptopSize))

  return p
}

export async function getVideoStreamWithSize(
  video: HTMLVideoElement,
  facingMode: FacingMode,
  minSize: {
    width: number
    height: number
  },
) {
  // auto close previous stream to release resource
  if (video.srcObject instanceof MediaStream) {
    closeStream(video, video.srcObject)
  }

  // request with given size
  let stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode,
      width: { min: minSize.width },
      height: { min: minSize.height },
    },
    audio: true,
  })
  let result = await waitStream(video, stream)

  // check if the dimension is swapped on mobile device
  function isSwapped() {
    if (
      result.width != minSize.width &&
      result.height != minSize.height &&
      result.width == minSize.height &&
      result.height == minSize.width
    ) {
      // swapped on mobile device
      return true
    }
    let expectSquare = minSize.width == minSize.height
    let gotSquare = result.width == result.height
    if (!expectSquare && gotSquare) {
      // swapped cropped on mobile device
      return true
    }
    // not swapped on laptop
    return false
  }
  let swapped = isSwapped()
  if (swapped) {
    closeStream(video, stream)
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode,
        // swap dimension for mobile device
        width: { min: minSize.height },
        height: { min: minSize.width },
      },
      audio: true,
    })
    result = await waitStream(video, stream)
  }

  return {
    ...result,
    swapped,
    stream,
  }
}

function waitStream(video: HTMLVideoElement, stream: MediaStream) {
  return new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve
    video.onerror = reject
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    video.play()
  }).then(() => {
    return {
      width: video.videoWidth,
      height: video.videoHeight,
      facingMode: stream.getVideoTracks()[0].getSettings().facingMode,
    }
  })
}

function closeStream(video: HTMLVideoElement, stream: MediaStream) {
  video.pause()
  video.srcObject = null
  stream.getTracks().forEach(track => {
    track.stop()
    stream.removeTrack(track)
  })
}
