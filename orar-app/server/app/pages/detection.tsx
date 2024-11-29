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

      <div class="ion-margin">
        <ion-button onclick={`toggleWebcam(this)`}>Start Camera</ion-button>
        {Script(/* javascript */ `
          function toggleWebcam(button) {
            if (button.textContent === 'Start Camera') {
              startWebcam({
                status: status_webcam,
                facingMode: 'user',
                video: webcamVideo,
                canvas: webcamCanvas,
                onMouthOpenness: (value) => {
                  lip_distance.textContent = 'mouth openness: ' + value
                },
                distortDegree: (value) => {
                  mouth.textContent = 'distortion degree: ' + value
                },
                poutDegree: (value) => {
                  poutDegree.textContent = 'pout degree: ' + value
                },
                grinDegree: (value) => {
                  grinDegree.textContent = 'grin degree: ' + value
                }
              })
              button.textContent = 'Stop Camera'
            } else {
              stopWebcam()
              button.textContent = 'Start Camera'
            }
          }
        `)}
      </div>

      <p id="status_webcam" class="ion-margin"></p>

      <span id="counter"></span>
      <span id="lip_distance" class="ion-margin"></span>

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

      <p id="mouth" class="ion-margin"></p>
      <p id="poutDegree" class="ion-margin"></p>
      <p id="grinDegree" class="ion-margin"></p>
    </ion-content>
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('train')}
    </ion-footer>
    {fitIonFooter}
  </>
)

function Main(_attrs: {}, context: Context) {}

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
