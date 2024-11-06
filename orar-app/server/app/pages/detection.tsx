import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { Context } from '../context.js'
// import { mapArray } from '../components/fragment.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { IonButton } from '../components/ion-button.js'
import { Link } from '../components/router.js'
import { iife, Script } from '../components/script.js'

// Import necessary functions and variables from app.ts
// import {
//   createFaceLandmarker,
//   detectVideoMimeType,
//   ActionCamera,
//   setStatusMessage,
//   saveFile,
//   setBoundingBoxMessage,
//   playAudio,
//   patchButton,
//   setButtonText,
// } from '/Users/shanpooo/orar-monorepo/orar-recorder/client/src/app.ts'

let style = Style(/* css */ `
#detection {
}
.tutorial-text {
  font-size: 20px; /* 可以根据需要调整字体大小 */
  color: #9b5cff; /* 文本颜色为白色 */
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
    <ion-text>
      <h1>Please place your head inside the shaded area</h1>
      <div id="detection">
        <Main />
      </div>
    </ion-text>

    {iife(() => {
      function test() {
        console.log('test')
      }
      test()
      console.log('iife')
    })}

    {Script(/* js */ `

`)}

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

let routes = {
  '/detection': {
    title: title('Detection'),
    description: 'TODO',
    menuUrl: '/detection',
    node: detectionPage,
  },
} satisfies Routes

export default { routes }
