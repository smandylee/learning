type Size = { width: number; height: number; area: number }

let cache: {
  user: Size[] | null
  environment: Size[] | null
} = {
  user: null,
  environment: null,
}

export async function getAvailableVideoSizes(options: {
  facingMode: 'user' | 'environment'
}) {
  let sizes = cache[options.facingMode]
  if (!sizes) {
    sizes = await measureAvailableVideoSizes(options)
    cache[options.facingMode] = sizes
  }
  return sizes
}

async function measureAvailableVideoSizes(options: {
  facingMode: 'user' | 'environment'
  verbose?: boolean
}) {
  let step = 10

  let availableSizes: Size[] = []

  function addSize(size: Size) {
    if (
      availableSizes.find(
        s => s.width === size.width && s.height === size.height,
      )
    ) {
      return
    }
    if (options.verbose) {
      console.log('add size', size)
    }
    availableSizes.push(size)
  }

  async function testIterate(width: number, height: number) {
    try {
      let size = await testVideoStream(options.facingMode, width, height)
      addSize({ ...size, area: size.width * size.height })
      if (width < size.width) {
        width = size.width
      }
      if (height < size.height) {
        height = size.height
      }
      await testIterate(width + step, height)
      await testIterate(width, height + step)
    } catch (error) {
      // not supported
    }
  }

  await testIterate(step, step)

  return availableSizes
}

export async function testVideoStream(
  facingMode: 'user' | 'environment',
  width: number,
  height: number,
) {
  let stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode,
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
  return size
}
