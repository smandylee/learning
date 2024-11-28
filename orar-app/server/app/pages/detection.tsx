import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import { Context, WsContext } from '../context.js'
// import { mapArray } from '../components/fragment.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { IonButton } from '../components/ion-button.js'
import { Link } from '../components/router.js'
import { iife, Script } from '../components/script.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { EarlyTerminate } from '../../exception.js'

// ...existing code...
;<head>
  // ...existing code...
  <script src="/path/to/node_modules/@tensorflow/tfjs-tflite/dist/tflite_web_api_client.js"></script>
  // ...existing code...
</head>
// ...existing code...

let style = Style(/* css */ `
#detection {
}
.tutorial-text {
  font-size: 20px; /* 可以根据需要调整字体大小 */
  color: #9b5cff; /* 文本颜色为白色 */
}
ion-text p{
  font-size: 15px;
  text-align: center;
  
}
#webcamVideo {
  border: 1px solid #9b5cff;
  width: 100%;
  height: 40dvh;
}
#webcamCanvas {
  border: 1px solid #9b5cff;
  width: 100%;
  height: 40dvh;
}
`)

let detectionPage = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <IonBackButton href="/app/train" backText="Train" color="light" />
        <ion-title>Detection</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-text color="primary">
        <p>Please place your head inside the shaded area</p>
        <div id="detection">
          <Main />
        </div>
      </ion-text>

      {loadClientPlugin({ entryFile: 'dist/client/webcam.js' }).node}

      <ion-button
        onclick={
          `startWebcam({` +
          `  status: status_webcam,` +
          `  facingMode: 'user',` +
          `  video: webcamVideo,` +
          `  canvas: webcamCanvas,` +
          `})`
        }
      >
        startWebcam
      </ion-button>

      <p id="status_webcam" class="ion-margin"></p>

      <span id="counter"></span>

      <div style="position: relative;">
        <video id="webcamVideo" muted playsinline></video>
        <canvas
          style="
            position: absolute;
            left: 0;
            top: 0;
        "
          id="webcamCanvas"
        ></canvas>
      </div>
    </ion-content>
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('train')}
    </ion-footer>
    {fitIonFooter}
  </>
)

function Main(_attrs: {}, context: Context) {}

// // Initialize necessary variables and elements
// let video = document.createElement('video')
// let canvas = document.createElement('canvas')
// let context2D = canvas.getContext('2d')!
// let actionCamera = new ActionCamera()

// // Add video and canvas elements to the DOM
// document.body.appendChild(video)
// document.body.appendChild(canvas)

// async function startRecordAction(action: SelectedAction) {
//   setUIState('started')
//   actionCamera.startCamera(action)
//   cameraControlBtn.disabled = true
//   playAudio('record-started.mp3')
// }

// startBtn.onclick = () => startRecordAction(action)

function Submit(attrs: {}, context: WsContext) {
  console.dir(context.args?.[0], { depth: 20 })
  context.ws.send(['update-text', '#counter', Date.now()])
  // throw EarlyTerminate
}

let routes = {
  '/detection': {
    title: title('Detection'),
    description: 'TODO',
    menuUrl: '/detection',
    node: detectionPage,
  },
  '/webcam/landmarks': {
    title: apiEndpointTitle,
    description: 'Face landmarks from mediapipe',
    node: <Submit />,
  },
} satisfies Routes

export default { routes }
