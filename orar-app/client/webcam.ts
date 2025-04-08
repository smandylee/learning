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
  actionContextToPixelUnit,
  ActionName,
  calcActionScore,
  calcDistance,
  calcMidpoint,
  getActiveActionFormula,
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
import { getVideoStream } from './camera.js'
import {
  tongueGameInit,
  tongueGameTeardown,
  tongueGameTick,
} from './tongue-game.js'

let warmup_interval = 2000
warmup_interval = 30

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
  width: 150px; 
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

// 苹果动画相关全局变量
let mouthOpenTimer = 0
let mouthOpenThreshold = 0.6
let appleStage = 1
let lastAppleUpdateTime = 0
let accumulatedOpenTime = 0
let totalOpenTime = 0
const MAX_OPEN_TIME = 6
let isTrainingCompleting = false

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

// 创建苹果咬一口的音效元素
let appleBiteAudio: HTMLAudioElement | null = null
function createAppleBiteAudio() {
  if (!appleBiteAudio) {
    appleBiteAudio = document.createElement('audio')
    appleBiteAudio.src = '/assets/apple/apple-bite.mp3'
    appleBiteAudio.id = 'appleBiteSound'
    appleBiteAudio.preload = 'auto'
    document.body.appendChild(appleBiteAudio)
    console.log('已创建苹果咬一口音效元素')
  }
}

// 播放苹果咬一口音效
function playAppleBiteSound() {
  try {
    // 确保音频元素存在
    if (!appleBiteAudio) {
      createAppleBiteAudio()
    }

    if (appleBiteAudio) {
      // 重置音频以便重新播放
      appleBiteAudio.currentTime = 0
      appleBiteAudio
        .play()
        .catch(err => console.warn('无法播放苹果咬一口音效:', err))
    }
  } catch (err) {
    console.warn('播放苹果咬一口音效时出错:', err)
  }
}

// 预加载牙刷和泡泡图像
preloadImages([
  '/assets/tongue-game/toothbrush.png',
  '/assets/tongue-game/bubble.png',
]).catch(err => console.error('Error preloading images:', err))

// 添加刷牙游戏相关变量
let brushingInterval: number | null = null
let brushDirection = 1
let brushPosition = 0
declare var brushSound: HTMLAudioElement
let brushAudio: HTMLAudioElement | null = null

// 创建一个管理刷牙游戏界面的组件类
class ToothbrushGameComponent {
  private toothbrushContainer: HTMLDivElement | null = null
  private bubbleContainer: HTMLDivElement | null = null
  private toothbrush: HTMLImageElement | null = null
  private parentElement: HTMLElement | null = null
  private mounted: boolean = false

  // 初始化组件
  setup(parentSelector?: string): void {
    // 如果已经创建过，则不重复创建
    if (this.toothbrushContainer) return

    // 创建牙刷容器
    this.toothbrushContainer = document.createElement('div')
    this.toothbrushContainer.id = 'toothbrushContainer'

    // 创建泡泡容器
    this.bubbleContainer = document.createElement('div')
    this.bubbleContainer.id = 'bubbleContainer'

    // 创建牙刷
    this.toothbrush = document.createElement('img')
    this.toothbrush.className = 'toothbrush'
    this.toothbrush.src = '/assets/tongue-game/toothbrush.png'
    this.toothbrush.style.display = 'block'

    // 添加到容器
    this.toothbrushContainer.appendChild(this.toothbrush)
    this.toothbrushContainer.appendChild(this.bubbleContainer)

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

  // 挂载组件到DOM
  mount(parentSelector?: string): void {
    if (!this.toothbrushContainer) {
      this.setup()
    }

    if (this.mounted) return

    if (parentSelector) {
      this.parentElement = document.querySelector(parentSelector)
    } else {
      this.parentElement =
        document.getElementById('webcamOutput') || document.body
    }

    if (this.parentElement && this.toothbrushContainer) {
      this.parentElement.appendChild(this.toothbrushContainer)
      this.mounted = true
      console.log(
        `已将toothbrushContainer挂载到${this.parentElement.id || 'body'}`,
      )
    }
  }

  // 卸载组件
  unmount(): void {
    if (this.toothbrushContainer && this.mounted) {
      if (document.body.contains(this.toothbrushContainer)) {
        this.toothbrushContainer.remove()
      }
      this.mounted = false
    }
  }

  // 清理组件
  cleanup(): void {
    this.stopBrushing()

    // 额外确保音频停止
    if (brushAudio) {
      brushAudio.remove()
      brushAudio = null
    }

    if (this.bubbleContainer) {
      while (this.bubbleContainer.firstChild) {
        this.bubbleContainer.removeChild(this.bubbleContainer.firstChild)
      }
    }

    // 卸载并重置组件
    this.unmount()
    this.toothbrushContainer = null
    this.bubbleContainer = null
    this.toothbrush = null
    this.parentElement = null
  }

  // 创建泡泡效果
  createBubbles(x: number, y: number): void {
    if (!this.bubbleContainer) return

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

      bubble.style.opacity = '0.8'
      bubble.style.transform = 'scale(0)'

      this.bubbleContainer.appendChild(bubble)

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
  startBrushing(): void {
    if (brushingInterval) return

    if (this.toothbrush) {
      this.toothbrush.style.display = 'block'
      brushingInterval = window.setInterval(() => this.animateBrush(), 50)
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
  stopBrushing(): void {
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
  animateBrush(): void {
    if (!this.toothbrush || !this.bubbleContainer) return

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
    const brushRect = this.toothbrush.getBoundingClientRect()

    // 从faceLandmarker获取面部特征点（如果在使用Lip retraction动作时已获取）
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
    this.createBubbles(bubbleX, bubbleY)

    // 更新牙刷位置
    this.toothbrush.style.transform = `translateX(calc(${brushPosition}px))`
  }

  // 获取组件元素
  getToothbrush(): HTMLImageElement | null {
    return this.toothbrush
  }

  isMounted(): boolean {
    return this.mounted
  }
}

// 创建全局单例实例
const toothbrushGame = new ToothbrushGameComponent()

// 初始化刷牙游戏组件
function setupToothbrushGame() {
  toothbrushGame.setup()
}

// 挂载刷牙游戏组件
function mountToothbrushGame(parentSelector?: string) {
  toothbrushGame.mount(parentSelector)
}

// 卸载刷牙游戏组件
function unmountToothbrushGame() {
  toothbrushGame.unmount()
}

// 清理刷牙游戏组件
function cleanupToothbrushGame() {
  toothbrushGame.cleanup()
}

// 开始刷牙动画
function startBrushing() {
  toothbrushGame.startBrushing()
}

// 停止刷牙动画
function stopBrushing() {
  toothbrushGame.stopBrushing()
}

// 创建泡泡效果 - 保留向后兼容的API
function createBubbles(x: number, y: number) {
  toothbrushGame.createBubbles(x, y)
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

  // 停止并重置苹果咬一口音效
  if (appleBiteAudio) {
    appleBiteAudio.pause()
    appleBiteAudio.currentTime = 0
  }

  if (!win.camera_session) return
  let session = win.camera_session
  win.camera_session = undefined
  return { session }
}

function resetWebcam(args: StartWebcamArgs) {
  stopWebcam()

  let { status, canvas, zoomCanvas } = args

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
  // 重置苹果图片到初始状态
  args.apple.style.backgroundImage = "url('/assets/apple/apple_1.png')"

  // 清理rice元素
  tongueGameTeardown()

  // 清理刷牙游戏
  cleanupToothbrushGame()

  let context = canvas.getContext('2d')
  let zoomContext = zoomCanvas.getContext('2d')
  if (!context || !zoomContext) {
    status.textContent = args.words.no_canvas
    return
  }
  context.clearRect(0, 0, canvas.width, canvas.height)
  zoomContext.clearRect(0, 0, zoomCanvas.width, zoomCanvas.height)

  return { current_round, context, zoomContext }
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
  // 重置苹果动画相关变量
  mouthOpenTimer = 0
  appleStage = 1
  lastAppleUpdateTime = 0
  accumulatedOpenTime = 0
  totalOpenTime = 0
  isTrainingCompleting = false

  // 创建苹果咬一口音效元素
  createAppleBiteAudio()

  let webcam = resetWebcam(args)
  if (!webcam) {
    return
  }
  let { current_round, context, zoomContext } = webcam
  let { status, facingMode, video } = args

  let models = await loadModels(args)

  status.textContent = args.words.loading_camera
  let resultPromise = getVideoStream(video, facingMode)

  resultPromise.catch(err => {
    status.textContent = `${args.words.error_getting_video_stream}: ${err.message}`
  })
  let result = await resultPromise
  let { stream } = result
  win.camera_stream = stream

  video.srcObject = stream
  video.play()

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
  let calibratePromise = new Promise(resolve =>
    setTimeout(resolve, warmup_interval),
  )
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
    zoomContext,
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
  zoomCanvas: HTMLCanvasElement
  scoreMaxSpan: HTMLElement
  scoreBarIndex: HTMLElement
  scoreSpan: HTMLElement
  scoreMin: number
  scoreMax: number
  scoreMean: number
  scoreDeviation: number
  targetScore: number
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
  zoomContext: CanvasRenderingContext2D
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
    zoomCanvas,
    context,
    zoomContext,
    tongueModel,
    jawModel,
    faceLandmarker,
    scoreMin,
    scoreMax,
    scoreMaxSpan,
    scoreSpan,
    scoreBarIndex,
    action_name,
  } = args
  let scoreRange = scoreMax - scoreMin
  let formula = getActiveActionFormula({ action_name })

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
    zoomCanvas.style.height = `${adjustedHeight}px`
  } else if (heightRatio > widthRatio) {
    // screen is not tall enough
    let adjustedWidth = video.videoWidth / heightRatio
    video.style.width = `${adjustedWidth}px`
    canvas.style.width = `${adjustedWidth}px`
    zoomCanvas.style.width = `${adjustedWidth}px`
  }
  videoRect = video.getBoundingClientRect()
  canvas.style.left = videoRect.left + 'px'
  zoomCanvas.style.left = videoRect.left + 'px'

  if (args.tongueModel) {
    tongueGameInit(videoRect)
  }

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

  // Variables for apple animation
  // 使用全局变量，不再需要重复定义
  // let mouthOpenTimer = 0
  // let mouthOpenThreshold = 0.6 // 嘴巴张开阈值
  // let appleStage = 1
  // let lastAppleUpdateTime = 0
  // let accumulatedOpenTime = 0 // 累计嘴巴打开时间
  // let totalOpenTime = 0 // 总计嘴巴打开时间(超过阈值的累计时间)
  // const MAX_OPEN_TIME = 5 // 最大打开时间为5秒，超过后结束练习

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

    // Handle apple animation based on mouth opening score
    if (args.apple && action_name.toLowerCase().includes('open')) {
      const currentTime = performance.now()
      const timestamp = currentTime - startTimeMs
      const remains = args.duration - timestamp

      if (percentage > mouthOpenThreshold) {
        // 嘴巴打开超过阈值
        const elapsed = currentTime - (lastAppleUpdateTime || currentTime)
        const elapsedSeconds = elapsed / 1000

        // 累计总打开时间
        totalOpenTime += elapsedSeconds

        // 显示剩余完成时间
        const remainingTime = Math.max(
          0,
          MAX_OPEN_TIME - totalOpenTime,
        ).toFixed(1)
        status.textContent = `请保持张嘴状态，还需 ${remainingTime} 秒完成`

        // 如果总打开时间超过最大值，结束练习
        if (totalOpenTime >= MAX_OPEN_TIME && !isTrainingCompleting) {
          // 标记为正在完成训练
          isTrainingCompleting = true

          // 显示成功消息
          status.textContent = '恭喜！您成功完成了练习'

          // 更新到最终的苹果图片
          appleStage = 6
          args.apple.style.backgroundImage = `url('/assets/apple/apple_6.png')`
          // 播放苹果咬一口的音效
          playAppleBiteSound()

          setTimeout(() => {
            // 播放成功音效
            try {
              const successAudio = document.getElementById(
                'successAudio',
              ) as HTMLAudioElement
              if (successAudio) {
                successAudio
                  .play()
                  .catch(err => console.warn('无法播放成功音效:', err))
              }
            } catch (err) {
              console.warn('播放成功音效时出错:', err)
            }
          }, 1000)

          // 显示成功特效
          try {
            // 尝试触发烟花特效（如果已加载）
            if (typeof (window as any).fireConfetti === 'function') {
              ;(window as any).fireConfetti(300) // 发射更多的彩色纸屑
            }
          } catch (err) {
            console.warn('显示成功特效时出错:', err)
          }

          // 停止摄像头并结束练习，延迟1秒
          setTimeout(() => {
            let result = stopWebcam()
            if (result) {
              args.onFinish(result)
            }
          }, 2000)

          return percentage
        }

        // 累计打开时间(用于图片切换)
        accumulatedOpenTime += elapsedSeconds

        // 每秒更新一次苹果图片，最多5个阶段
        if (accumulatedOpenTime >= 1 && appleStage < 5) {
          appleStage++
          args.apple.style.backgroundImage = `url('/assets/apple/apple_${appleStage}.png')`
          // 播放苹果咬一口的音效
          playAppleBiteSound()
          // 重置累计时间，准备下一次更新
          accumulatedOpenTime = 0
        }
      } else {
        // 嘴巴没有达到阈值，恢复默认状态信息
        if (remains > 0) {
          status.textContent = `${args.words.remaining}: ${(remains / 1000).toFixed(1)} ${args.words.seconds}`
        }
      }

      // 更新时间戳，用于下一帧计算
      lastAppleUpdateTime = currentTime
    }

    return percentage
  }

  while (args.current_round === win.camera_round) {
    i++
    status.textContent = args.words.detecting
    status.textContent = `${args.words.detecting} (${video.videoWidth}x${video.videoHeight})`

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
    // context.clearRect(0, 0, canvas.width, canvas.height)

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
    actionContext = actionContextToPixelUnit({
      context: actionContext,
      canvas: canvas,
    })

    let score = actionContext.faceLandmarks
      ? formula.calcScore(actionContext)
      : null

    // store into buffer
    let currentTimeMs = performance.now()
    let timestamp = currentTimeMs - startTimeMs
    // patch: take less sample to reduce memory usage
    let min_sample_interval = 50 // 50ms interval is 20FPS
    if (
      all_timestamps.length == 0 ||
      timestamp - all_timestamps[all_timestamps.length - 1] >
        min_sample_interval
    ) {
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

    context.clearRect(0, 0, canvas.width, canvas.height)

    let drawLandmarks = false
    drawLandmarks = true

    if (drawLandmarks && args.tongueModel) {
      drawTongueLandmarks(tongueLandmarkResult, {
        canvas,
        context,
        drawingUtils,
      })
    }

    if (drawLandmarks && args.jawModel) {
      drawJawLandmarks(jawLandmarkResult, {
        canvas,
        context,
        drawingUtils,
      })
    }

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

    // no need game element for diagnose
    if (score != null && args.type === 'diagnose') {
      onScore(score)
    }

    // for games that has interaction only when score is available
    if (score != null && args.type === 'training') {
      switch (action_name) {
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
          // 使苹果大小随着嘴巴张开程度变化
          let height = calcDistance(lowerLip, upperLip)
          // 基础大小
          let baseSize = innerEyeDistance * targetScore * videoRect.height
          // 根据分数比例调整苹果大小，最小为基础大小，最大为基础大小的2.5倍
          let dynamicSize = baseSize + baseSize * 1.5 * percentage
          apple.style.setProperty('--size', `${dynamicSize}px`)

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
          if (!toothbrushGame.isMounted()) {
            setupToothbrushGame()

            // 先尝试添加到webcamOutput
            const webcamOutput = document.getElementById('webcamOutput')
            if (webcamOutput) {
              mountToothbrushGame('#webcamOutput')
              console.log('已将toothbrushContainer挂载到webcamOutput')
            } else {
              // 如果webcamOutput不存在，则添加到document.body
              mountToothbrushGame()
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
          console.log('toothbrush', toothbrushGame.getToothbrush())
          console.log('score', score)

          // 如果牙刷元素存在
          if (toothbrushGame.getToothbrush()) {
            // 更新牙刷位置到右嘴角
            toothbrushGame.getToothbrush()!.style.display = 'block'
            const toothbrushOffsetX = -30 // 调整牙刷水平位置

            toothbrushGame.getToothbrush()!.style.left = `${mouthLeftPosX + toothbrushOffsetX}px`
            toothbrushGame.getToothbrush()!.style.top = `${mouthLeftPosY}px`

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

    // for games that has interaction even when score is not available
    if (args.type == 'training') {
      switch (action_name) {
        case 'Tongue Up':
        case 'Tongue Down':
        case 'Tongue Left':
        case 'Tongue Right': {
          tongueGameTick({
            formula,
            action_name,
            actionContext,
            score,
            targetScore: args.targetScore,
            scoreMean: args.scoreMean,
            scoreDeviation: args.scoreDeviation,
            videoRect,
            canvas: args.canvas,
            context: args.context,
            bufferCanvas: buffer_canvas,
            shouldZoom: args.type == 'training',
            zoomCanvas: args.zoomCanvas,
            zoomContext: args.zoomContext,
          })
          break
        }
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
  setupToothbrushGame,
  startBrushing,
  stopBrushing,
  cleanupToothbrushGame,
  mountToothbrushGame,
  unmountToothbrushGame,
  createAppleBiteAudio,
  playAppleBiteSound,
})

// 为了解决循环导入问题，直接在这里重新定义loadTf函数
async function loadTf() {
  if (!win.tf) {
    win.tf = await import('@tensorflow/tfjs')
  }
  return win.tf
}
