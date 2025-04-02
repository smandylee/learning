import { CameraSession, WindowStub } from './internal'
import { getAvailableVideoSizes } from './camera-size'
import {
  new_oklab,
  new_rgb,
  oklab_to_rgb,
  range,
  rgb_to_css_string,
} from 'oklab.ts/dist/oklab'
import {
  createFaceLandmarker,
  detectFaceLandmarks,
  FaceLandmarkerIndex as Index,
} from './face-landmarker'
import { DrawingUtils, FaceLandmarker } from '@mediapipe/tasks-vision'
import {
  ActionContext,
  ActionName,
  calcActionScore,
  calcDistance,
} from './action-analyser'
import type * as tf from '@tensorflow/tfjs'
import {
  createTongueLandmarker,
  detectTongueLandmarks,
  TongueLandmarkerResult,
  drawTongueLandmarks,
} from './tongue-landmarker'
import {
  createJawLandmarker,
  detectJawLandmarks,
  drawJawLandmarks,
  JawLandmarkerResult,
} from './jaw-landmarker'
import { Random } from '@beenotung/tslib/random.js'
import { SECOND } from '@beenotung/tslib/time.js'

// Rice game styles
const riceGameStyles = document.createElement('style')
riceGameStyles.textContent = `
.rice {
  position: absolute;
  width: 10px;
  height: auto;
  transition: transform 0.2s, opacity 0.3s;
  pointer-events: none;
  z-index: 100;
}

#riceContainer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 2;
  pointer-events: none;
}
`
document.head.appendChild(riceGameStyles)

// 添加刷牙游戏样式
const brushToothGameStyles = document.createElement('style')
brushToothGameStyles.textContent = `
#toothbrushContainer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 3;
  pointer-events: none;
  display: flex;
  justify-content: center;
  align-items: center;
}

.toothbrush {
  position: absolute;
  width: 100px; 
  height: auto;
  pointer-events: none;
  transition: transform 0.2s ease;
}

#bubbleContainer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 9;
}

.bubble {
  position: absolute;
  pointer-events: none;
  transition: all 0.3s ease-out;
  opacity: 0.5;
  transform-origin: center;
  filter: drop-shadow(0 0 2px rgba(255, 255, 255, 0.5));
  z-index: 11;
}
`
document.head.appendChild(brushToothGameStyles)

let win = window as any as WindowStub

win.camera_round = (win.camera_round || 0) + 1

let oklab = new_oklab()
let rgb = new_rgb()
let targetScore = 0.4

// 预加载图片资源
function preloadImages(imageUrls: string[]): Promise<void[]> {
  const loadPromises = imageUrls.map(url => {
    return new Promise<void>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve()
      img.onerror = () => {
        console.error(`Failed to load image: ${url}`)
        resolve() // 即使加载失败也继续
      }
      img.src = url
    })
  })
  return Promise.all(loadPromises)
}

// 预加载牙刷和泡泡图像
preloadImages([
  '/assets/tongue-game/toothbrush.png',
  '/assets/tongue-game/bubble.png',
]).catch(err => console.error('Error preloading images:', err))

// 添加rice相关的变量和资源
let riceContainer: HTMLDivElement | null = null
let leftRightFoodPaths = [
  '/assets/tongue-game/rice.webp',
  '/assets/tongue-game/cake.webp',
  '/assets/tongue-game/donut.webp',
]
let upDownFoodPaths = [
  '/assets/tongue-game/candy.webp',
  '/assets/tongue-game/marshmallow.webp',
  '/assets/tongue-game/lollipop.webp',
]
declare var eatingSound: HTMLAudioElement

// 添加刷牙游戏相关变量
let toothbrushContainer: HTMLDivElement | null = null
let bubbleContainer: HTMLDivElement | null = null
let toothbrush: HTMLImageElement | null = null
let brushingInterval: number | null = null
let brushDirection = 1
let brushPosition = 0
declare var brushSound: HTMLAudioElement
let brushAudio: HTMLAudioElement | null = null

// 预加载rice图片
function preloadRice() {
  if (!riceContainer) {
    riceContainer = document.createElement('div')
    riceContainer.id = 'riceContainer'
    riceContainer.style.position = 'absolute'
    riceContainer.style.width = '100%'
    riceContainer.style.height = '100%'
    riceContainer.style.zIndex = '2'
    riceContainer.style.pointerEvents = 'none'
  }
}

// 初始化刷牙游戏组件
function setupToothbrushGame() {
  // 创建牙刷容器
  if (!toothbrushContainer) {
    toothbrushContainer = document.createElement('div')
    toothbrushContainer.id = 'toothbrushContainer'

    // 创建泡泡容器
    bubbleContainer = document.createElement('div')
    bubbleContainer.id = 'bubbleContainer'

    // 创建牙刷
    toothbrush = document.createElement('img')
    toothbrush.className = 'toothbrush'
    toothbrush.src = '/assets/tongue-game/toothbrush.png'
    toothbrush.style.display = 'block'

    // 添加到DOM
    toothbrushContainer.appendChild(toothbrush)
    toothbrushContainer.appendChild(bubbleContainer)

    // 创建刷牙音效
    if (!brushAudio) {
      brushAudio = document.createElement('audio')
      brushAudio.src = '/assets/tongue-game/brushing-teeth-audio.mp3'
      brushAudio.id = 'brushSound'
      brushAudio.preload = 'auto'
      brushAudio.loop = true
      document.body.appendChild(brushAudio)
      console.log('已创建刷牙音效元素')
    }
  }
}

// 创建泡泡效果
function createBubbles(x: number, y: number) {
  if (!bubbleContainer) return

  const numBubbles = Math.floor(Math.random() * 3) + 3 // 每帧生成3-5个泡泡

  for (let i = 0; i < numBubbles; i++) {
    const bubble = document.createElement('img')
    bubble.src = '/assets/tongue-game/bubble.png'
    bubble.className = 'bubble'

    // 泡泡大小随机(20-50像素)
    const size = Math.random() * 30
    bubble.style.width = `${size}px`
    bubble.style.height = `${size}px`

    // 从牙刷点随机偏移位置
    const offsetX = (Math.random() - 0.5) * 80
    const offsetY = (Math.random() - 0.5) * 10

    bubble.style.left = `${x + offsetX - size / 2}px`
    bubble.style.top = `${y + offsetY - size / 2}px`

    console.log('创建泡泡，位置:', {
      x: x + offsetX - size / 2,
      y: y + offsetY - size / 2,
    })

    bubble.style.opacity = '0.8'
    bubble.style.transform = 'scale(0)'

    bubbleContainer.appendChild(bubble)

    // 动画泡泡
    requestAnimationFrame(() => {
      bubble.style.transition = 'all 0.4s ease-out'
      bubble.style.transform = 'scale(1)'
      bubble.style.opacity = '1'
    })

    // 动画结束后移除泡泡
    setTimeout(() => {
      bubble.style.opacity = '0'
      bubble.style.transform = 'scale(0.5) translateY(-15px)'
      setTimeout(() => bubble.remove(), 300)
    }, 800)
  }
}

// 开始刷牙动画
function startBrushing() {
  if (brushingInterval) return

  if (toothbrush) {
    toothbrush.style.display = 'block'
    brushingInterval = window.setInterval(animateBrush, 50)
  }

  // 播放刷牙声音
  if (brushAudio) {
    brushAudio.currentTime = 0
    brushAudio.play().catch(err => console.warn('Error playing sound:', err))
    console.log('开始播放刷牙声音')
  } else {
    console.warn('刷牙音效未加载')
  }
}

// 停止刷牙动画
function stopBrushing() {
  if (brushingInterval) {
    clearInterval(brushingInterval)
    brushingInterval = null
  }

  // 停止播放刷牙声音
  if (brushAudio) {
    brushAudio.pause()
    brushAudio.currentTime = 0
    console.log('已停止播放刷牙声音')
  }
}

// 刷牙动画
function animateBrush() {
  if (!toothbrush || !bubbleContainer) return

  // 计算移动区域
  const moveArea = 80 // 移动范围
  const moveOffset = moveArea / 2 // 将范围居中

  brushPosition += 10 * brushDirection

  if (brushPosition >= moveOffset) {
    brushDirection = -1
    brushPosition = moveOffset
  } else if (brushPosition <= -moveOffset) {
    brushDirection = 1
    brushPosition = -moveOffset
  }

  // 获取牙刷位置
  const brushRect = toothbrush.getBoundingClientRect()
  console.log('牙刷位置:', {
    x: brushRect.x,
    y: brushRect.y,
    width: brushRect.width,
    height: brushRect.height,
  })

  // 从faceLandmarker获取面部特征点（如果在使用Lip retraction动作时已获取）
  let mouthLeft, mouthRight, upperLip, lowerLip
  let bubbleX, bubbleY

  // 检查是否存在toothbrushGameState，并且有存储的嘴部位置
  if (
    (win as any).toothbrushGameState &&
    (win as any).toothbrushGameState.mouthPositions
  ) {
    const positions = (win as any).toothbrushGameState.mouthPositions

    // 使用存储的嘴部位置数据
    const leftX = positions.leftX
    const rightX = positions.rightX
    const topY = positions.topY
    const bottomY = positions.bottomY

    // 计算泡泡的随机位置，在左嘴角右边到右嘴角中间区域内
    const minX = leftX + (rightX - leftX) * 0.2 // 左嘴角右侧20%处
    const maxX = leftX + (rightX - leftX) * 0.7 // 右嘴角前30%处
    const randomX = Math.random() * (maxX - minX) + minX

    // 确保垂直位置在上下嘴唇之间
    const minY = topY
    const maxY = bottomY
    const randomY = Math.random() * (maxY - minY) + minY

    bubbleX = randomX
    bubbleY = randomY
  } else {
    // 如果没有存储的嘴部位置，则使用牙刷位置作为参考
    bubbleX = brushRect.x + brushRect.width + 20
    bubbleY = brushRect.y
  }

  // 创建泡泡
  createBubbles(bubbleX, bubbleY)

  // 更新牙刷位置
  toothbrush.style.transform = `translateX(calc(${brushPosition}px))`
}

// 清理刷牙游戏
function cleanupToothbrushGame() {
  stopBrushing()

  // 额外确保音频停止
  if (brushAudio) {
    brushAudio.pause()
    brushAudio.currentTime = 0

    // 移除音频元素
    if (document.body.contains(brushAudio)) {
      brushAudio.remove()
    }
    brushAudio = null
  }

  if (bubbleContainer) {
    while (bubbleContainer.firstChild) {
      bubbleContainer.removeChild(bubbleContainer.firstChild)
    }
  }

  if (toothbrushContainer) {
    if (document.body.contains(toothbrushContainer)) {
      toothbrushContainer.remove()
    }
    toothbrushContainer = null
    bubbleContainer = null
    toothbrush = null
  }

  if ((win as any).toothbrushGameState) {
    ;(win as any).toothbrushGameState = undefined
  }
}

// 创建rice元素
function createRice(
  parentElement: HTMLElement,
  x: number,
  y: number,
  foodType: 'leftRight' | 'upDown' = 'leftRight',
) {
  const rice = document.createElement('img')
  const foodSrc =
    foodType === 'leftRight'
      ? Random.element(leftRightFoodPaths)
      : Random.element(upDownFoodPaths)
  rice.src = foodSrc
  rice.className = 'rice'
  rice.style.position = 'absolute'

  // 根据不同食物设置不同的尺寸
  if (foodSrc.includes('lollipop')) {
    rice.style.width = '60px' // 棒棒糖更大
  } else if (foodSrc.includes('cake')) {
    rice.style.width = '55px' // 蛋糕更大
  } else {
    rice.style.width = '40px' // 其他食物保持原来大小
  }

  rice.style.height = 'auto'
  rice.style.left = `${x}px`
  rice.style.top = `${y}px`
  rice.style.transition = 'transform 0.2s, opacity 0.3s'
  rice.style.pointerEvents = 'none'
  rice.dataset.eaten = 'false'

  riceContainer?.appendChild(rice)
  return rice
}

// 重置rice效果
function cleanupRice() {
  if (riceContainer) {
    while (riceContainer.firstChild) {
      riceContainer.removeChild(riceContainer.firstChild)
    }
    riceContainer.remove()
    riceContainer = null
  }

  // 重置舌头游戏状态
  if (win.tongueGameState) {
    win.tongueGameState = undefined
  }
}

// type Point = {
//   x: number
//   y: number
// }

// function triangleArea(p1: Point, p2: Point, p3: Point): number {
//   return (
//     Math.abs(
//       p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y),
//     ) / 2
//   )
// }

// let lipsUpperOuter = [146, 61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291]
// let lipsLowerOuter = [146, 91, 181, 84, 17, 314, 405, 321, 375, 291]
// let lipsUpperInner = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308]
// let lipsLowerInner = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308]

// let landmarks: Array<{ x: number; y: number }> = [] // Initialize landmarks

// let upperOuterPoints = extractLipsCoordinates(landmarks, lipsUpperOuter)
// let lowerOuterPoints = extractLipsCoordinates(landmarks, lipsLowerOuter)
// let upperInnerPoints = extractLipsCoordinates(landmarks, lipsUpperInner)
// let lowerInnerPoints = extractLipsCoordinates(landmarks, lipsLowerInner)

// function extractLipsCoordinates(
//   landmarks: Array<{ x: number; y: number }>,
//   indices: number[],
// ): Point[] {
//   return indices.map(index => ({
//     x: landmarks[index].x,
//     y: landmarks[index].y,
//   }))
// }

// let allOuterLipsPoints = [...upperOuterPoints, ...lowerOuterPoints]
// let allInnerLipsPoints = [...upperInnerPoints, ...lowerInnerPoints]

// function calArea(vertices: Point[]) {
//   let n = vertices.length
//   let area = 0
//   for (let i = 1; i < n - 1; i++) {
//     area += triangleArea(vertices[0], vertices[i], vertices[i + 1])
//   }
//   return area
// }

async function loadTongueModel() {
  if (!win.tongue_model) {
    win.tongue_model = await createTongueLandmarker()
  }
  return win.tongue_model
}

async function loadJawModel() {
  if (!win.jaw_model) {
    win.jaw_model = await createJawLandmarker()
  }
  return win.jaw_model
}

async function loadFaceLandmarker() {
  if (!win.face_landmarker) {
    win.face_landmarker = await createFaceLandmarker({ runningMode: 'VIDEO' })
  }
  return win.face_landmarker
}

function stopWebcam() {
  win.camera_round = (win.camera_round || 0) + 1
  if (win.camera_stream) {
    win.camera_stream.getTracks().forEach(track => {
      track.stop()
      win.camera_stream?.removeTrack(track)
    })
    win.camera_stream = undefined
  }

  // 停止刷牙音效
  if (brushAudio) {
    brushAudio.pause()
    brushAudio.currentTime = 0
    console.log('Webcam停止，已停止播放刷牙声音')
  }

  if (!win.camera_session) return
  let session = win.camera_session
  win.camera_session = undefined
  return { session }
}

function resetWebcam(args: StartWebcamArgs) {
  stopWebcam()

  let { status, canvas } = args

  // increment camera round, to stop previous round
  let current_round = win.camera_round || 0
  current_round++
  win.camera_round = current_round

  // reset state
  args.scoreMaxSpan.textContent = ''
  args.scoreMaxSpan.dataset.rawScore = ''
  args.scoreSpan.textContent = ''
  args.scoreBarIndex.style.left = '0%'
  args.apple.style.setProperty('--size', '0px')

  // 清理rice元素
  cleanupRice()

  // 清理刷牙游戏
  cleanupToothbrushGame()

  let context = canvas.getContext('2d')
  if (!context) {
    status.textContent = args.words.no_canvas
    return
  }
  context.clearRect(0, 0, canvas.width, canvas.height)

  return { current_round, context }
}

async function loadModels(args: StartWebcamArgs) {
  let { status } = args

  let faceLandmarkerPromise = loadFaceLandmarker()
  let tongueModelPromise = args.load_tongue ? loadTongueModel() : null
  let jawModelPromise = args.load_jaw ? loadJawModel() : null
  status.textContent = args.words.loading_facial_models
  faceLandmarkerPromise.catch(err => {
    status.textContent = `${args.words.error_loading_facial_models}: ${err.message}`
  })
  let faceLandmarker = await faceLandmarkerPromise

  if (tongueModelPromise) {
    status.textContent = args.words.loading_tongue_model
    tongueModelPromise.catch((err: Error) => {
      status.textContent = `${args.words.error_loading_tongue_model}: ${err.message}`
    })
  }
  let tongueModel = await tongueModelPromise

  if (jawModelPromise) {
    status.textContent = args.words.loading_jaw_model
    jawModelPromise.catch(err => {
      status.textContent = `${args.words.error_loading_jaw_model}: ${err.message}`
    })
  }
  let jawModel = await jawModelPromise

  return {
    faceLandmarker,
    tongueModel,
    jawModel,
  }
}

async function startWebcam(args: StartWebcamArgs) {
  let webcam = resetWebcam(args)
  if (!webcam) {
    return
  }
  let { current_round, context } = webcam
  let { status, facingMode, video } = args

  let models = await loadModels(args)

  status.textContent = args.words.getting_video_sizes
  let sizes = await getAvailableVideoSizes({
    facingMode,
    onTest(size) {
      status.textContent = `${args.words.testing_camera} ${size.width}x${size.height}...`
    },
  })
  sizes.sort((a, b) => b.area - a.area)
  status.textContent = `${args.words.available_sizes}: ${sizes.map(s => `${s.width}x${s.height}`).join(', ')}`
  if (sizes.length === 0) {
    status.textContent = args.words.no_available_sizes
    return
  }
  status.textContent = `${args.words.loading_camera}: ${sizes[0].width}x${sizes[0].height}...`
  let testSize = sizes[1]
  let streamPromise = navigator.mediaDevices
    .getUserMedia({
      video: {
        facingMode: { exact: facingMode },
        width: { min: testSize.width },
        height: { min: testSize.height },
      },
      audio: true,
    })
    .catch(err =>
      navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { min: testSize.width },
          height: { min: testSize.height },
        },
        audio: true,
      }),
    )
  streamPromise.catch(err => {
    status.textContent = `${args.words.error_getting_video_stream}: ${err.message}`
  })
  let stream = await streamPromise
  win.camera_stream = stream

  video.srcObject = stream
  video.play()

  status.textContent = args.words.loading_video
  await new Promise(resolve => (args.video.onloadedmetadata = resolve))

  while (video.videoWidth === 0 || video.videoHeight === 0) {
    status.textContent = args.words.waiting_for_video_to_load
    await new Promise(resolve => setTimeout(resolve))
  }

  buffer_canvas.width = video.videoWidth
  buffer_canvas.height = video.videoHeight
  buffer_context.drawImage(
    video,
    0,
    0,
    buffer_canvas.width,
    buffer_canvas.height,
  )

  // warm up models and calibrating camera
  status.textContent = args.words.calibrating
  let calibratePromise = new Promise(resolve => setTimeout(resolve, 2000))
  let faceLandmarkerPromise = Promise.resolve().then(() =>
    detectFaceLandmarks(models.faceLandmarker, buffer_canvas),
  )
  const tongueModel = models.tongueModel
  let tongueLandmarkerPromise = tongueModel
    ? loadTf().then(async tf => {
        let faceLandmarker = await faceLandmarkerPromise
        let result = await detectTongueLandmarks(
          tongueModel,
          faceLandmarker,
          buffer_canvas,
          buffer_canvas,
        )
      })
    : null
  const jawModel = models.jawModel
  let jawLandmarkerPromise = jawModel
    ? loadTf().then(async tf => {
        let faceLandmarker = await faceLandmarkerPromise
        let result = await detectJawLandmarks(
          jawModel,
          faceLandmarker,
          buffer_canvas,
          buffer_canvas,
        )
      })
    : null
  faceLandmarkerPromise.catch((err: Error) => {
    status.textContent = `${args.words.error_loading_facial_models}: ${err.message}`
  })
  tongueLandmarkerPromise?.catch((err: Error) => {
    status.textContent = `${args.words.error_loading_tongue_model}: ${err.message}`
  })
  await faceLandmarkerPromise
  await tongueLandmarkerPromise
  await calibratePromise

  status.textContent = args.words.camera_ready
  args.loadingHint.hidden = true

  safeLoopWebcam({
    current_round,
    context,
    ...models,
    ...args,
  })
}

export type StartWebcamArgs = {
  type: 'diagnose' | 'training'
  status: HTMLElement
  loadingHint: HTMLElement
  facingMode: 'user' | 'environment'
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  scoreMaxSpan: HTMLElement
  scoreBarIndex: HTMLElement
  scoreSpan: HTMLElement
  scoreMin: number
  scoreMax: number
  scoreMean: number
  scoreDeviation: number
  apple: HTMLElement
  action_name: ActionName
  load_tongue: boolean
  load_jaw: boolean
  duration: number
  onFinish: (args: { session: CameraSession }) => void
  words: {
    remaining: string
    seconds: string
    paused: string
    time_up: string
    no_face: string
    calibrating: string
    detecting: string
    loading_tongue_model: string
    loading_jaw_model: string
    loading_facial_models: string
    error_loading_facial_models: string
    error_loading_tongue_model: string
    error_loading_jaw_model: string
    no_canvas: string
    getting_video_sizes: string
    testing_camera: string
    available_sizes: string
    no_available_sizes: string
    loading_camera: string
    error_getting_video_stream: string
    loading_video: string
    waiting_for_video_to_load: string
    camera_ready: string
    error_in_webcam_loop: string
  }
}
type LoopWebcamArgs = StartWebcamArgs & {
  current_round: number
  context: CanvasRenderingContext2D
  tongueModel: tf.GraphModel | null
  jawModel: tf.GraphModel | null
  faceLandmarker: FaceLandmarker
}

function safeLoopWebcam(args: LoopWebcamArgs) {
  loopWebcam(args).catch(err => {
    console.error(err)
    args.status.textContent = `${args.words.error_in_webcam_loop}: ${err.message}`
    stopWebcam()
  })
}

let buffer_canvas = document.createElement('canvas')
let buffer_context = buffer_canvas.getContext('2d')!

async function loopWebcam(args: LoopWebcamArgs) {
  let {
    current_round,
    status,
    video,
    canvas,
    context,
    tongueModel,
    jawModel,
    faceLandmarker,
    scoreMin,
    scoreMax,
    scoreMaxSpan,
    scoreSpan,
    scoreBarIndex,
  } = args
  let scoreRange = scoreMax - scoreMin

  if (current_round !== win.camera_round) {
    // current has ended
    stopWebcam()
    return
  }

  buffer_canvas.width = video.videoWidth
  buffer_canvas.height = video.videoHeight

  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  let videoRect = video.getBoundingClientRect()
  let widthRatio = video.videoWidth / videoRect.width
  let heightRatio = video.videoHeight / videoRect.height

  if (widthRatio > heightRatio) {
    // screen is not wide enough
    let adjustedHeight = video.videoHeight / widthRatio
    video.style.height = `${adjustedHeight}px`
    canvas.style.height = `${adjustedHeight}px`
  } else if (heightRatio > widthRatio) {
    // screen is not tall enough
    let adjustedWidth = video.videoWidth / heightRatio
    video.style.width = `${adjustedWidth}px`
    canvas.style.width = `${adjustedWidth}px`
  }
  videoRect = video.getBoundingClientRect()
  canvas.style.left = videoRect.left + 'px'

  let drawingUtils = new DrawingUtils(context)

  let startTimeMs = 0

  // each frame: 1
  let all_timestamps: number[] = []
  // each frame: 478 x 3
  let all_face_landmarks: number[] = []
  // each frame: 52 x 1
  let all_face_blendshapes: number[] = []
  win.camera_session = {
    all_timestamps,
    all_face_landmarks,
    all_face_blendshapes,
  }

  let i = 0
  let accScore: number | null = null

  // TODO only increment when score > passing threshold
  let accDuration = 0

  function onScore(score: number) {
    let z_score = (score - args.scoreMean) / args.scoreDeviation
    if (
      args.scoreMaxSpan.textContent == '' ||
      accScore === null ||
      score > accScore
    ) {
      accScore = score
      scoreMaxSpan.dataset.rawScore = score.toString()
      scoreMaxSpan.textContent = z_score.toFixed(3)
    }
    scoreSpan.textContent = z_score.toFixed(3)

    // calc percentage
    let percentage = (score - scoreMin) / scoreRange
    if (percentage < 0) percentage = 0
    if (percentage > 1) percentage = 1

    // adjust score index position
    scoreBarIndex.style.left = `${percentage * 100}%`

    return percentage
  }

  // 在初始化部分添加
  if (args.action_name === 'Tongue Left') {
    preloadRice()
    // 确保riceContainer添加到正确的父元素
    const webcamOutput = document.getElementById('webcamOutput')
    if (
      webcamOutput &&
      riceContainer &&
      !webcamOutput.contains(riceContainer)
    ) {
      webcamOutput.appendChild(riceContainer)
    }
  }

  while (args.current_round === win.camera_round) {
    i++
    status.textContent = args.words.detecting

    // draw video to buffer canvas, to snapshot for face landmarker and tongue landmarker
    buffer_context.drawImage(
      video,
      0,
      0,
      buffer_canvas.width,
      buffer_canvas.height,
    )

    // detect face landmarks
    let faceLandmarkResult = detectFaceLandmarks(faceLandmarker, buffer_canvas)
    context.clearRect(0, 0, canvas.width, canvas.height)

    if (faceLandmarkResult.faceLandmarks.length === 0) {
      // no face detected
      status.textContent = args.words.no_face
      await new Promise(requestAnimationFrame)
      continue
    }

    // detect tongue landmarks
    let tongueLandmarkResult: TongueLandmarkerResult = tongueModel
      ? await detectTongueLandmarks(
          tongueModel,
          faceLandmarkResult,
          buffer_canvas,
          buffer_canvas,
        )
      : {}

    // detect jaw landmarks
    let jawLandmarkResult: JawLandmarkerResult = jawModel
      ? await detectJawLandmarks(
          jawModel,
          faceLandmarkResult,
          buffer_canvas,
          buffer_canvas,
        )
      : {}

    startTimeMs ||= performance.now()

    let actionContext: ActionContext = {
      faceLandmarks: faceLandmarkResult.faceLandmarks[0],
      faceBlendshapes: faceLandmarkResult.faceBlendshapes[0],
      tongueLandmark: tongueLandmarkResult,
      jawLandmark: jawLandmarkResult,
    }

    // TODO default score to null instead of zero
    let score = actionContext.faceLandmarks
      ? calcActionScore({
          action_name: args.action_name,
          context: actionContext,
        }).score
      : 0

    // store into buffer
    let currentTimeMs = performance.now()
    let timestamp = currentTimeMs - startTimeMs
    {
      all_timestamps.push(timestamp)
      let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
      for (let i = 0; i < 478; i++) {
        let faceLandmark = faceLandmarks[i]
        all_face_landmarks.push(faceLandmark.x)
        all_face_landmarks.push(faceLandmark.y)
        all_face_landmarks.push(faceLandmark.z)
      }
      let faceBlendshapes = faceLandmarkResult.faceBlendshapes[0].categories
      for (let i = 0; i < 52; i++) {
        all_face_blendshapes.push(faceBlendshapes[i].score)
      }
    }

    let remains = args.duration - timestamp
    if (remains > 0) {
      status.textContent = `${args.words.remaining}: ${(remains / 1000).toFixed(1)} ${args.words.seconds}`
    } else {
      status.textContent = args.words.time_up
    }

    for (const landmarks of faceLandmarkResult.faceLandmarks) {
      // break
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_TESSELATION,
      //   { color: '#C0C0C070', lineWidth: 1 },
      // )
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,
      //   { color: "#FF3030" }
      // );
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW,
      //   { color: "#FF3030" }
      // );
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,
      //   { color: "#30FF30" }
      // );
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW,
      //   { color: "#30FF30" }
      // );
      drawingUtils.drawConnectors(
        landmarks,
        FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
        { color: '#E0E0E0' },
      )
      drawingUtils.drawConnectors(
        landmarks,
        FaceLandmarker.FACE_LANDMARKS_LIPS,
        { color: '#E0E0E0' },
      )
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
      //   { color: '#FF3030' },
      // )
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
      //   { color: '#30FF30' },
      // )
    }

    drawTongueLandmarks(tongueLandmarkResult, {
      canvas,
      context,
      drawingUtils,
    })

    drawJawLandmarks(jawLandmarkResult, {
      canvas,
      context,
      drawingUtils,
    })

    // reference: https://raw.githubusercontent.com/tensorflow/tfjs-models/646992fd7ab8237c0dc908f2526301414b417c95/face-landmarks-detection/mesh_map.jpg

    // philtrum (人中) top: 2
    // philtrum (人中) bottom: 0

    // upper lips: 11,12
    // lower lips: 15,16

    // jaw top: 18
    // jaw bottom: 152

    // cheek left: 291 367
    // cheek right: 61 138

    // mouth left: 61
    // mouth right: 291

    // eyes left: 33
    // eyes right: 263

    // mouth top: 0
    // mouth bottom: 17

    // inside mouth left: 78
    // inside mouth right: 308

    // inside mouth top: 13
    // inside mouth bottom: 14

    if (score != null && args.type === 'diagnose') {
      onScore(score)
    }
    if (score != null && args.type === 'training') {
      switch (args.action_name) {
        case 'Open jaw wide': {
          let { apple } = args

          // calc mouth openness score
          let percentage = onScore(score)

          // [bio-feedback] get face landmarks
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          let upperLip = faceLandmarks[Index.upper_lip_bottom_middle]
          if (!upperLip) {
            debugger
          }
          let lowerLip = faceLandmarks[Index.lower_lip_top_middle]
          let innerEyeDistance = calcDistance(
            faceLandmarks[Index.left_eye_inner],
            faceLandmarks[Index.right_eye_inner],
          )

          // [bio-feedback] move to center of mouth, not top of lisp
          let x = (upperLip.x + lowerLip.x) / 2
          let y = (upperLip.y + lowerLip.y) / 2
          apple.style.left = `${x * videoRect.width + videoRect.left}px`
          apple.style.top = `${y * videoRect.height}px`

          // [bio-feedback] adjust height based on mouth openness
          // TODO change to use the target set by clinician
          let height = calcDistance(lowerLip, upperLip)
          let size = innerEyeDistance * targetScore * videoRect.height
          apple.style.setProperty('--size', `${size}px`)

          // [bio-feedback] adjust color based on mouth openness
          oklab.L = 0.71
          oklab.a = percentage * range.a.range + range.a.min
          oklab.b = range.b.max
          oklab_to_rgb(oklab, rgb)
          apple.style.backgroundColor = rgb_to_css_string(rgb)

          // args?.onMouthOpenness(mouthOpen)
          break
        }
        case 'Tongue Left': {
          // 计算得分百分比
          let percentage = onScore(score)

          // 获取舌头和面部特征点
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          let tongueTip = tongueLandmarkResult.tongue_tip?.center

          if (!tongueTip) {
            // 如果没有检测到舌头，不显示米粒
            break
          }

          // 获取面部定位点，用于放置米粒
          let mouthLeft = faceLandmarks[Index.outer_lip_left_middle]
          let mouthRight = faceLandmarks[Index.outer_lip_right_middle]
          let mouthMidpoint = {
            x: (mouthLeft.x + mouthRight.x) / 2,
            y: (mouthLeft.y + mouthRight.y) / 2,
          }

          // 将坐标转换为视口坐标
          const mouthLeftPosX = mouthLeft.x * videoRect.width + videoRect.left
          const mouthLeftPosY = mouthLeft.y * videoRect.height
          const tongueTipPosX = tongueTip.x * videoRect.width + videoRect.left
          const tongueTipPosY = tongueTip.y * videoRect.height

          // 确保riceContainer存在
          if (!riceContainer || !document.body.contains(riceContainer)) {
            preloadRice()
            const webcamOutput = document.getElementById('webcamOutput')
            if (webcamOutput && riceContainer) {
              webcamOutput.appendChild(riceContainer)
            }
          }

          // 创建静态变量来跟踪舌头位置和米粒状态
          if (!win.tongueGameState) {
            win.tongueGameState = {
              hasTongueReturned: true, // 初始状态，允许生成米粒
              hasRice: false, // 初始状态，没有米粒
              currentRice: null, // 当前的米粒元素
              currentRiceOffset: { x: 0, y: 0 }, // 米粒位置相对于左嘴角的偏移量
            }
          }

          const gameState = win.tongueGameState

          // 检查舌头是否在嘴巴中间位置
          const isTongueInMiddle = onScore(score) < 0.05

          // 检查舌头是否从左侧返回到中间位置
          if (isTongueInMiddle && !gameState.hasTongueReturned) {
            gameState.hasTongueReturned = true
            console.log('舌头已回到中间位置，可以生成新米粒')
          }

          // 动态管理米粒
          if (riceContainer) {
            // 如果舌头在中间位置，且之前已吃掉米粒或初始状态，则生成新米粒
            if (gameState.hasTongueReturned && !gameState.hasRice) {
              // 计算左嘴角的确切位置并添加随机偏移
              const randomOffsetX = Math.random() * 10 - 5 // -5到5像素的随机偏移
              const randomOffsetY = Math.random() * 10 - 5 // -5到5像素的随机偏移

              // 应用随机偏移到基准位置
              const riceX = mouthLeftPosX + randomOffsetX
              const riceY = mouthLeftPosY + randomOffsetY

              console.log('生成新米粒', {
                riceX,
                riceY,
                左嘴角位置: {
                  x: mouthLeftPosX,
                  y: mouthLeftPosY,
                },
                舌尖位置: {
                  x: tongueTipPosX,
                  y: tongueTipPosY,
                },
                随机偏移: {
                  x: randomOffsetX,
                  y: randomOffsetY,
                },
              })

              gameState.currentRice = createRice(
                riceContainer,
                riceX,
                riceY,
                'leftRight',
              )
              gameState.hasRice = true
              gameState.hasTongueReturned = false // 重置状态，等待舌头再次返回中间
            }

            // 如果存在米粒，让米粒跟随脸部运动
            if (gameState.currentRice && gameState.hasRice) {
              // 获取米粒当前位置相对于左嘴角的偏移量
              // 如果没有存储偏移量，则计算并存储
              if (!gameState.currentRiceOffset) {
                gameState.currentRiceOffset = {
                  x:
                    parseFloat(gameState.currentRice.style.left) -
                    mouthLeftPosX,
                  y:
                    parseFloat(gameState.currentRice.style.top) - mouthLeftPosY,
                }
              }

              // 应用存储的偏移量
              const riceX = mouthLeftPosX + gameState.currentRiceOffset.x
              const riceY = mouthLeftPosY + gameState.currentRiceOffset.y

              // 更新米粒位置
              gameState.currentRice.style.left = `${riceX}px`
              gameState.currentRice.style.top = `${riceY}px`
              console.log('米粒位置', {
                x: riceX,
                y: riceY,
              })

              // 计算和记录米粒与舌尖的距离
              const distanceX = riceX - tongueTipPosX
              const distance = distanceX

              console.log('米粒与舌尖的距离:', {
                'distance': distance.toFixed(0),
                '米粒位置': { x: riceX.toFixed(0), y: riceY.toFixed(0) },
                '舌尖位置': {
                  x: tongueTipPosX.toFixed(0),
                  y: tongueTipPosY.toFixed(0),
                },
                '左嘴角位置': {
                  x: mouthLeftPosX.toFixed(0),
                  y: mouthLeftPosY.toFixed(0),
                },
                'distance > 0': distance > 0,
                'tongueTip.x < mouthMidpoint.x': tongueTip.x < mouthMidpoint.x,
                'percentage > 0.3': percentage > 0.3,
                'isTongueInMiddle': isTongueInMiddle,
              })

              // 如果舌头靠近米粒，且舌头在左侧
              if (
                distance <= 0 && // 检测距离，当舌尖到达或超过米粒位置时
                score > 0.5
              ) {
                gameState.currentRice.dataset.eaten = 'true'
                gameState.currentRice.style.transform = 'scale(0.1)'
                gameState.currentRice.style.opacity = '0'
                gameState.hasRice = false // 标记米粒已被吃掉
                gameState.hasTongueReturned = false // 重置状态，等待舌头返回中间

                // 添加控制台日志提示
                console.log('米粒被吃掉了！请将舌头移回中间位置～')

                // 播放吃米粒的声音
                if (eatingSound) {
                  eatingSound.currentTime = 0
                  eatingSound.play().catch(err => {
                    console.warn('Error playing sound:', err)
                  })
                }

                // 定时移除米粒
                setTimeout(() => {
                  if (
                    gameState.currentRice &&
                    gameState.currentRice.parentNode
                  ) {
                    gameState.currentRice.parentNode.removeChild(
                      gameState.currentRice,
                    )
                    gameState.currentRice = null
                  }
                }, 300)
              }
            }
          }

          break
        }
        case 'Tongue Right': {
          // 计算得分百分比
          let percentage = onScore(score)

          // 获取舌头和面部特征点
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          let tongueTip = tongueLandmarkResult.tongue_tip?.center

          if (!tongueTip) {
            // 如果没有检测到舌头，不显示米粒
            break
          }

          // 获取面部定位点，用于放置米粒
          let mouthLeft = faceLandmarks[Index.outer_lip_left_middle]
          let mouthRight = faceLandmarks[Index.outer_lip_right_middle]
          let mouthMidpoint = {
            x: (mouthLeft.x + mouthRight.x) / 2,
            y: (mouthLeft.y + mouthRight.y) / 2,
          }

          // 将坐标转换为视口坐标
          const mouthRightPosX = mouthRight.x * videoRect.width + videoRect.left
          const mouthRightPosY = mouthRight.y * videoRect.height
          const tongueTipPosX = tongueTip.x * videoRect.width + videoRect.left
          const tongueTipPosY = tongueTip.y * videoRect.height

          // 确保riceContainer存在
          if (!riceContainer || !document.body.contains(riceContainer)) {
            preloadRice()
            const webcamOutput = document.getElementById('webcamOutput')
            if (webcamOutput && riceContainer) {
              webcamOutput.appendChild(riceContainer)
            }
          }

          // 创建静态变量来跟踪舌头位置和米粒状态
          if (!win.tongueGameState) {
            win.tongueGameState = {
              hasTongueReturned: true, // 初始状态，允许生成米粒
              hasRice: false, // 初始状态，没有米粒
              currentRice: null, // 当前的米粒元素
              currentRiceOffset: { x: 0, y: 0 }, // 米粒位置相对于右嘴角的偏移量
            }
          }

          const gameState = win.tongueGameState

          // 检查舌头是否在嘴巴中间位置
          const isTongueInMiddle = onScore(score) < 0.1

          // 检查舌头是否从右侧返回到中间位置
          if (isTongueInMiddle && !gameState.hasTongueReturned) {
            gameState.hasTongueReturned = true
            console.log('舌头已回到中间位置，可以生成新米粒')
          }

          // 动态管理米粒
          if (riceContainer) {
            // 如果舌头在中间位置，且之前已吃掉米粒或初始状态，则生成新米粒
            if (gameState.hasTongueReturned && !gameState.hasRice) {
              // 计算右嘴角的确切位置并添加随机偏移
              const randomOffsetX = Math.random() * 10 - 5 // -5到5像素的随机偏移
              const randomOffsetY = Math.random() * 10 - 5 // -5到5像素的随机偏移

              // 应用随机偏移到基准位置
              const riceX = mouthRightPosX + randomOffsetX
              const riceY = mouthRightPosY + randomOffsetY

              console.log('生成新米粒', {
                riceX,
                riceY,
                右嘴角位置: {
                  x: mouthRightPosX,
                  y: mouthRightPosY,
                },
                舌尖位置: {
                  x: tongueTipPosX,
                  y: tongueTipPosY,
                },
                随机偏移: {
                  x: randomOffsetX,
                  y: randomOffsetY,
                },
              })

              gameState.currentRice = createRice(
                riceContainer,
                riceX,
                riceY,
                'leftRight',
              )
              gameState.hasRice = true
              gameState.hasTongueReturned = false // 重置状态，等待舌头再次返回中间
            }

            // 如果存在米粒，让米粒跟随脸部运动
            if (gameState.currentRice && gameState.hasRice) {
              // 获取米粒当前位置相对于右嘴角的偏移量
              // 如果没有存储偏移量，则计算并存储
              if (!gameState.currentRiceOffset) {
                gameState.currentRiceOffset = {
                  x:
                    parseFloat(gameState.currentRice.style.left) -
                    mouthRightPosX,
                  y:
                    parseFloat(gameState.currentRice.style.top) -
                    mouthRightPosY,
                }
              }

              // 应用存储的偏移量
              const riceX = mouthRightPosX + gameState.currentRiceOffset.x
              const riceY = mouthRightPosY + gameState.currentRiceOffset.y

              // 更新米粒位置
              gameState.currentRice.style.right = `${riceX}px`
              gameState.currentRice.style.top = `${riceY}px`
              console.log('米粒位置', {
                x: riceX,
                y: riceY,
              })

              // 计算和记录米粒与舌尖的距离
              const distanceX = tongueTipPosX - riceX
              const distance = distanceX

              console.log('米粒与舌尖的距离:', {
                'distance': distance.toFixed(0),
                '米粒位置': { x: riceX.toFixed(0), y: riceY.toFixed(0) },
                '舌尖位置': {
                  x: tongueTipPosX.toFixed(0),
                  y: tongueTipPosY.toFixed(0),
                },
                '右嘴角位置': {
                  x: mouthRightPosX.toFixed(0),
                  y: mouthRightPosY.toFixed(0),
                },
                'distance > 0': distance > 0,
                'percentage > 0.3': onScore(score).toFixed(3),
                'isTongueInMiddle': isTongueInMiddle,
              })

              // 如果舌头靠近米粒，且舌头在右侧
              if (
                distance <= 0 && // 检测距离，当舌尖到达或超过米粒位置时
                score > 0.7
              ) {
                gameState.currentRice.dataset.eaten = 'true'
                gameState.currentRice.style.transform = 'scale(0.1)'
                gameState.currentRice.style.opacity = '0'
                gameState.hasRice = false // 标记米粒已被吃掉
                gameState.hasTongueReturned = false // 重置状态，等待舌头返回中间

                // 添加控制台日志提示
                console.log('米粒被吃掉了！请将舌头移回中间位置～')

                // 播放吃米粒的声音
                if (eatingSound) {
                  eatingSound.currentTime = 0
                  eatingSound.play().catch(err => {
                    console.warn('Error playing sound:', err)
                  })
                }

                // 定时移除米粒
                setTimeout(() => {
                  if (
                    gameState.currentRice &&
                    gameState.currentRice.parentNode
                  ) {
                    gameState.currentRice.parentNode.removeChild(
                      gameState.currentRice,
                    )
                    gameState.currentRice = null
                  }
                }, 300)
              }
            }
          }

          break
        }
        case 'Tongue Up': {
          // 计算得分百分比
          let percentage = onScore(score)

          // 获取舌头和面部特征点
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          let tongueTip = tongueLandmarkResult.tongue_tip?.center

          if (!tongueTip) {
            // 如果没有检测到舌头，不显示米粒
            break
          }

          // 获取面部定位点，用于放置米粒
          let upperLip = faceLandmarks[Index.upper_lip_top_middle]
          let lowerLip = faceLandmarks[Index.lower_lip_bottom_middle]
          let mouthMidpoint = {
            x: (upperLip.x + lowerLip.x) / 2,
            y: (upperLip.y + lowerLip.y) / 2,
          }

          // 将坐标转换为视口坐标
          const upperLipPosX = upperLip.x * videoRect.width + videoRect.left
          const upperLipPosY = upperLip.y * videoRect.height
          const tongueTipPosX = tongueTip.x * videoRect.width + videoRect.left
          const tongueTipPosY = tongueTip.y * videoRect.height

          // 确保riceContainer存在
          if (!riceContainer || !document.body.contains(riceContainer)) {
            preloadRice()
            const webcamOutput = document.getElementById('webcamOutput')
            if (webcamOutput && riceContainer) {
              webcamOutput.appendChild(riceContainer)
            }
          }

          // 创建静态变量来跟踪舌头位置和米粒状态
          if (!win.tongueGameState) {
            win.tongueGameState = {
              hasTongueReturned: true, // 初始状态，允许生成米粒
              hasRice: false, // 初始状态，没有米粒
              currentRice: null, // 当前的米粒元素
              currentRiceOffset: { x: 0, y: 0 }, // 米粒位置相对于上嘴唇的偏移量
            }
          }

          const gameState = win.tongueGameState

          // 检查舌头是否在嘴巴中间位置
          const isTongueInMiddle = onScore(score) < 0.05

          // 检查舌头是否从上方返回到中间位置
          if (isTongueInMiddle && !gameState.hasTongueReturned) {
            gameState.hasTongueReturned = true
            console.log('舌头已回到中间位置，可以生成新米粒')
          }

          // 动态管理米粒
          if (riceContainer) {
            // 如果舌头在中间位置，且之前已吃掉米粒或初始状态，则生成新米粒
            if (gameState.hasTongueReturned && !gameState.hasRice) {
              // 计算上嘴唇的确切位置并添加随机偏移
              const randomOffsetX = Math.random() * 10 - 5 // -5到5像素的随机偏移
              const randomOffsetY = Math.random() * 10 - 5 // -5到5像素的随机偏移

              // 应用随机偏移到基准位置
              const riceX = upperLipPosX + randomOffsetX
              const riceY = upperLipPosY + randomOffsetY

              console.log('生成新米粒', {
                riceX,
                riceY,
                上嘴唇位置: {
                  x: upperLipPosX,
                  y: upperLipPosY,
                },
                舌尖位置: {
                  x: tongueTipPosX,
                  y: tongueTipPosY,
                },
                随机偏移: {
                  x: randomOffsetX,
                  y: randomOffsetY,
                },
              })

              gameState.currentRice = createRice(
                riceContainer,
                riceX,
                riceY,
                'upDown',
              )
              gameState.hasRice = true
              gameState.hasTongueReturned = false // 重置状态，等待舌头再次返回中间
            }

            // 如果存在米粒，让米粒跟随脸部运动
            if (gameState.currentRice && gameState.hasRice) {
              // 获取米粒当前位置相对于上嘴唇的偏移量
              // 如果没有存储偏移量，则计算并存储
              if (!gameState.currentRiceOffset) {
                gameState.currentRiceOffset = {
                  x:
                    parseFloat(gameState.currentRice.style.left) - upperLipPosX,
                  y: parseFloat(gameState.currentRice.style.top) - upperLipPosY,
                }
              }

              // 应用存储的偏移量
              const riceX = upperLipPosX + gameState.currentRiceOffset.x
              const riceY = upperLipPosY + gameState.currentRiceOffset.y

              // 更新米粒位置
              gameState.currentRice.style.left = `${riceX}px`
              gameState.currentRice.style.top = `${riceY}px`
              console.log('米粒位置', {
                x: riceX,
                y: riceY,
              })

              // 计算和记录米粒与舌尖的距离
              const distanceY = tongueTipPosY - riceY
              const distance = distanceY

              console.log('米粒与舌尖的距离:', {
                'distance': distance.toFixed(0),
                '米粒位置': { x: riceX.toFixed(0), y: riceY.toFixed(0) },
                '舌尖位置': {
                  x: tongueTipPosX.toFixed(0),
                  y: tongueTipPosY.toFixed(0),
                },
                '上嘴唇位置': {
                  x: upperLipPosX.toFixed(0),
                  y: upperLipPosY.toFixed(0),
                },
                'distance > 0': distance > 0,
                'tongueTip.y > upperLip.y': tongueTip.y > upperLip.y,
                'percentage > 0.3': onScore(score).toFixed(3),
                'isTongueInMiddle': isTongueInMiddle,
              })

              // 如果舌头靠近米粒，且得分足够高
              if (
                distance >= 0 && // 检测距离，当舌尖到达或超过米粒位置时
                score > 0.5
              ) {
                gameState.currentRice.dataset.eaten = 'true'
                gameState.currentRice.style.transform = 'scale(0.1)'
                gameState.currentRice.style.opacity = '0'
                gameState.hasRice = false // 标记米粒已被吃掉
                gameState.hasTongueReturned = false // 重置状态，等待舌头返回中间

                // 添加控制台日志提示
                console.log('米粒被吃掉了！请将舌头移回中间位置～')

                // 播放吃米粒的声音
                if (eatingSound) {
                  eatingSound.currentTime = 0
                  eatingSound.play().catch(err => {
                    console.warn('Error playing sound:', err)
                  })
                }

                // 定时移除米粒
                setTimeout(() => {
                  if (
                    gameState.currentRice &&
                    gameState.currentRice.parentNode
                  ) {
                    gameState.currentRice.parentNode.removeChild(
                      gameState.currentRice,
                    )
                    gameState.currentRice = null
                  }
                }, 300)
              }
            }
          }

          break
        }
        case 'Tongue Down': {
          // 计算得分百分比
          let percentage = onScore(score)

          // 获取舌头和面部特征点
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]
          let tongueTip = tongueLandmarkResult.tongue_tip?.center

          if (!tongueTip) {
            // 如果没有检测到舌头，不显示米粒
            break
          }

          // 获取面部定位点，用于放置米粒
          let upperLip = faceLandmarks[Index.upper_lip_top_middle]
          let lowerLip = faceLandmarks[Index.lower_lip_bottom_middle]
          let mouthMidpoint = {
            x: (upperLip.x + lowerLip.x) / 2,
            y: (upperLip.y + lowerLip.y) / 2,
          }

          // 将坐标转换为视口坐标
          const lowerLipPosX = lowerLip.x * videoRect.width + videoRect.left
          const lowerLipPosY = lowerLip.y * videoRect.height
          const tongueTipPosX = tongueTip.x * videoRect.width + videoRect.left
          const tongueTipPosY = tongueTip.y * videoRect.height

          // 确保riceContainer存在
          if (!riceContainer || !document.body.contains(riceContainer)) {
            preloadRice()
            const webcamOutput = document.getElementById('webcamOutput')
            if (webcamOutput && riceContainer) {
              webcamOutput.appendChild(riceContainer)
            }
          }

          // 创建静态变量来跟踪舌头位置和米粒状态
          if (!win.tongueGameState) {
            win.tongueGameState = {
              hasTongueReturned: true, // 初始状态，允许生成米粒
              hasRice: false, // 初始状态，没有米粒
              currentRice: null, // 当前的米粒元素
              currentRiceOffset: { x: 0, y: 0 }, // 米粒位置相对于下嘴唇的偏移量
            }
          }

          const gameState = win.tongueGameState

          // 检查舌头是否在嘴巴中间位置
          const isTongueInMiddle = onScore(score) < 1

          // 检查舌头是否从下方返回到中间位置
          if (isTongueInMiddle && !gameState.hasTongueReturned) {
            gameState.hasTongueReturned = true
            console.log('舌头已回到中间位置，可以生成新米粒')
          }

          // 动态管理米粒
          if (riceContainer) {
            // 如果舌头在中间位置，且之前已吃掉米粒或初始状态，则生成新米粒
            if (gameState.hasTongueReturned && !gameState.hasRice) {
              // 计算下嘴唇的确切位置并添加随机偏移
              const randomOffsetX = Math.random() * 10 - 5 // -5到5像素的随机偏移
              const randomOffsetY = Math.random() * 10 - 5 // -5到5像素的随机偏移

              // 应用随机偏移到基准位置
              const riceX = lowerLipPosX + randomOffsetX
              const riceY = lowerLipPosY + randomOffsetY

              console.log('生成新米粒', {
                riceX,
                riceY,
                下嘴唇位置: {
                  x: lowerLipPosX,
                  y: lowerLipPosY,
                },
                舌尖位置: {
                  x: tongueTipPosX,
                  y: tongueTipPosY,
                },
                随机偏移: {
                  x: randomOffsetX,
                  y: randomOffsetY,
                },
              })

              gameState.currentRice = createRice(
                riceContainer,
                riceX,
                riceY,
                'upDown',
              )
              gameState.hasRice = true
              gameState.hasTongueReturned = false // 重置状态，等待舌头再次返回中间
            }

            // 如果存在米粒，让米粒跟随脸部运动
            if (gameState.currentRice && gameState.hasRice) {
              // 获取米粒当前位置相对于下嘴唇的偏移量
              // 如果没有存储偏移量，则计算并存储
              if (!gameState.currentRiceOffset) {
                gameState.currentRiceOffset = {
                  x:
                    parseFloat(gameState.currentRice.style.left) - lowerLipPosX,
                  y: parseFloat(gameState.currentRice.style.top) - lowerLipPosY,
                }
              }

              // 应用存储的偏移量
              const riceX = lowerLipPosX + gameState.currentRiceOffset.x
              const riceY = lowerLipPosY + gameState.currentRiceOffset.y

              // 更新米粒位置
              gameState.currentRice.style.left = `${riceX}px`
              gameState.currentRice.style.top = `${riceY}px`
              console.log('米粒位置', {
                x: riceX,
                y: riceY,
              })

              // 计算和记录米粒与舌尖的距离
              const distanceY = tongueTipPosY - riceY
              const distance = distanceY

              console.log('米粒与舌尖的距离:', {
                'distance': distance.toFixed(0),
                '米粒位置': { x: riceX.toFixed(0), y: riceY.toFixed(0) },
                '舌尖位置': {
                  x: tongueTipPosX.toFixed(0),
                  y: tongueTipPosY.toFixed(0),
                },
                '下嘴唇位置': {
                  x: lowerLipPosX.toFixed(0),
                  y: lowerLipPosY.toFixed(0),
                },
                'distance > 0': distance >= 0,
                'percentage > 0.3': percentage > 1.8,
                'isTongueInMiddle': isTongueInMiddle,
              })
              console.log('percentage', percentage)
              console.log('onScore(score)', onScore(score))
              console.log('score', score)
              console.log('scoreRange', scoreRange)
              console.log('scoreMax', scoreMax)
              console.log('scoreMin', scoreMin)

              // 如果舌头靠近米粒，且得分足够高
              if (
                distance >= 0 && // 检测距离，当舌尖到达或超过米粒位置时
                score > 1.8
              ) {
                gameState.currentRice.dataset.eaten = 'true'
                gameState.currentRice.style.transform = 'scale(0.1)'
                gameState.currentRice.style.opacity = '0'
                gameState.hasRice = false // 标记米粒已被吃掉
                gameState.hasTongueReturned = false // 重置状态，等待舌头返回中间

                // 添加控制台日志提示
                console.log('米粒被吃掉了！请将舌头移回中间位置～')

                // 播放吃米粒的声音
                if (eatingSound) {
                  eatingSound.currentTime = 0
                  eatingSound.play().catch(err => {
                    console.warn('Error playing sound:', err)
                  })
                }

                // 定时移除米粒
                // TODO also reduce the difficulty in next round
                let tongueGameTimeoutInterval = 5 * SECOND
                setTimeout(() => {
                  if (
                    gameState.currentRice &&
                    gameState.currentRice.parentNode
                  ) {
                    gameState.currentRice.parentNode.removeChild(
                      gameState.currentRice,
                    )
                    gameState.currentRice = null
                  }
                }, tongueGameTimeoutInterval)
              }
            }
          }

          break
        }
        case 'Lip retraction': {
          // 计算得分百分比
          let percentage = onScore(score)

          // 获取面部特征点
          let faceLandmarks = faceLandmarkResult.faceLandmarks[0]

          // 获取嘴角位置
          let mouthRight = faceLandmarks[Index.outer_lip_right_middle]
          let mouthLeft = faceLandmarks[Index.outer_lip_left_middle]
          let upperLip = faceLandmarks[Index.upper_lip_top_middle]
          let lowerLip = faceLandmarks[Index.lower_lip_bottom_middle]

          // 将坐标转换为视口坐标
          const mouthLeftPosX = mouthLeft.x * videoRect.width + videoRect.left
          const mouthLeftPosY = mouthLeft.y * videoRect.height
          const mouthRightPosX = mouthRight.x * videoRect.width + videoRect.left
          const mouthRightPosY = mouthRight.y * videoRect.height
          const upperLipPosY = upperLip.y * videoRect.height
          const lowerLipPosY = lowerLip.y * videoRect.height

          // 确保刷牙游戏组件存在
          if (
            !toothbrushContainer ||
            !document.body.contains(toothbrushContainer)
          ) {
            setupToothbrushGame()

            // 先尝试添加到webcamOutput
            const webcamOutput = document.getElementById('webcamOutput')
            if (webcamOutput && toothbrushContainer) {
              webcamOutput.appendChild(toothbrushContainer)
              console.log('已将toothbrushContainer添加到webcamOutput')
            } else {
              // 如果webcamOutput不存在，则添加到document.body
              if (toothbrushContainer) {
                document.body.appendChild(toothbrushContainer)
              }
            }
          }

          // 初始化刷牙游戏状态
          if (!(win as any).toothbrushGameState) {
            ;(win as any).toothbrushGameState = {
              isBrushing: false,
              mouthPositions: null,
            }
          }

          const gameState = (win as any).toothbrushGameState

          // 存储嘴部位置数据，供animateBrush函数使用
          gameState.mouthPositions = {
            leftX: mouthLeftPosX,
            leftY: mouthLeftPosY,
            rightX: mouthRightPosX,
            rightY: mouthRightPosY,
            topY: upperLipPosY,
            bottomY: lowerLipPosY,
          }

          // 设置阈值，当得分超过此值时开始刷牙动画
          const brushingThreshold = 1.5
          console.log('toothbrush', toothbrush)
          console.log('score', score)

          // 如果牙刷元素存在
          if (toothbrush) {
            // 更新牙刷位置到右嘴角
            toothbrush.style.display = 'block'
            const toothbrushOffsetX = -30 // 调整牙刷水平位置

            toothbrush.style.left = `${mouthLeftPosX + toothbrushOffsetX}px`
            toothbrush.style.top = `${mouthLeftPosY}px`

            // 根据得分决定是否刷牙
            if (score > brushingThreshold) {
              // 如果得分超过阈值，开始刷牙动画
              if (!gameState.isBrushing) {
                gameState.isBrushing = true
                startBrushing()
                console.log('开始刷牙动画，得分:', percentage)
              }
            } else {
              // 如果得分低于阈值，停止刷牙动画
              if (gameState.isBrushing) {
                gameState.isBrushing = false
                stopBrushing()
                console.log('停止刷牙动画，得分:', percentage)
              }
            }
          }

          break
        }
        default:
          onScore(score)
        // TODO add real-time bio feedback
        // throw new Error(`Unknown action id: ${args.action_id}`)
      }
    }

    if (timestamp >= args.duration) {
      // 确保在训练结束时停止刷牙音效
      if (args.action_name === 'Lip retraction') {
        stopBrushing()

        // 额外确保音频停止
        if (brushAudio) {
          brushAudio.pause()
          brushAudio.currentTime = 0
          console.log('训练结束，已停止播放刷牙声音')
        }
      }

      let result = stopWebcam()
      if (result) {
        args.onFinish(result)
      }
      return
    }

    await new Promise(requestAnimationFrame) // Wait for next frame
  }

  stopWebcam()
}

// Expose startWebcam function to window object
Object.assign(window, {
  loadModels,
  resetWebcam,
  startWebcam,
  stopWebcam,
  cleanupRice,
  setupToothbrushGame,
  startBrushing,
  stopBrushing,
  cleanupToothbrushGame,
})

// 为了解决循环导入问题，直接在这里重新定义loadTf函数
async function loadTf() {
  if (!win.tf) {
    win.tf = await import('@tensorflow/tfjs')
  }
  return win.tf
}
