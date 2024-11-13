export type Size = { width: number; height: number; area: number }

let cache: {
  user: Size[] | null
  environment: Size[] | null
} = {
  user: null,
  environment: null,
}

export async function getAvailableVideoSizes(options: {
  facingMode: 'user' | 'environment'
  onSize?: (size: Size) => void
  onTest?: (size: Size) => void
  onError?: (error: Error, size: Size) => void
}) {
  let sizes = cache[options.facingMode]
  if (!sizes) {
    sizes = await measureAvailableVideoSizes(options)
    cache[options.facingMode] = sizes
  }
  return sizes
}

export async function measureAvailableVideoSizes(options: {
  facingMode: 'user' | 'environment'
  onSize?: (size: Size) => void
  onTest?: (size: Size) => void
  onError?: (error: Error, size: Size) => void
}) {
  let step = 10

  let availableSizes: Size[] = []

  async function testIterate(size: Size) {
    try {
      options.onTest?.(size)
      size = await testVideoStream(options.facingMode, size)
      options.onSize?.(size)
      availableSizes.push(size)
      await testIterate({
        width: size.width,
        height: size.height + step,
        area: size.width * size.height,
      })
    } catch (error) {
      // not supported
      options.onError?.(error as Error, size)
    }
  }

  await testIterate({ width: step, height: step, area: step * step })

  return availableSizes
}

export async function testVideoStream(
  facingMode: 'user' | 'environment',
  size: Size,
) {
  let stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode,
      width: { min: size.width },
      height: { min: size.height },
    },
  })
  let video = document.createElement('video')
  video.srcObject = stream
  video.play()
  size = await new Promise<Size>(resolve => {
    video.onloadedmetadata = () => {
      resolve({
        width: video.videoWidth,
        height: video.videoHeight,
        area: video.videoWidth * video.videoHeight,
      })
    }
  })
  video.srcObject = null
  stream.getTracks().forEach(track => {
    track.stop()
    stream.removeTrack(track)
  })
  return size
}
