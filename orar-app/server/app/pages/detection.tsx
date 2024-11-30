import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext, WsContext } from '../context.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { Script } from '../components/script.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { proxy } from '../../../db/proxy.js'
import { Page } from '../components/page.js'
import { BackToLink } from '../components/back-to-link.js'
import { getAuthUser, getAuthUserRole } from '../auth/user.js'
import { capitalize } from '@beenotung/tslib/string.js'

let style = Style(/* css */ `
#detection {
}
ion-text p {
  font-size: 15px;
  text-align: center;
}
#scoreBar {
  position: relative;
  margin: 0.25rem 1rem;
}
#scoreBarIndex {
  position: absolute;
  height: 1rem;
  transform: translateX(-50%);
  top: 0;
}
#scoreBarBackground {
  height: 1rem;
  background: linear-gradient(to right, #f00, #0f0);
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

export type DetectionType = 'diagnose' | 'training'

function Detection(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let patient_id = +params.get('patient')!
  let type = params.get('type')! as DetectionType
  let action_id = +params.get('action')!

  let title = capitalize(type || 'detection')

  if (type !== 'diagnose' && type !== 'training') {
    if (patient_id) {
      return (
        <Page id="detection" title="Detection">
          <p class="error">Invalid detection type</p>
          <BackToLink
            title="Patient Profile"
            href={`/app/profile?patient=${patient_id}`}
          />
        </Page>
      )
    }
    return (
      <Page id="detection" title="Detection">
        <p class="error">Invalid detection type</p>
        <BackToLink title="Home Page" href="/" />
      </Page>
    )
  }

  let user = getAuthUser(context)
  if (!user) {
    return (
      <Page id="detection" title={title}>
        <p class="error">This page is only available to logged in users.</p>
        <BackToLink title="Login" href="/" />
      </Page>
    )
  }
  let role = getAuthUserRole(context)
  if (role === 'patient') patient_id = user.id!
  let patient = patient_id ? proxy.patient[patient_id] : null
  if (!patient) {
    return (
      <Page id="detection" title={title}>
        <p class="error">Patient not found</p>
        <BackToLink title="Patient List" href="/patient-list" />
      </Page>
    )
  }

  let action = proxy.action[action_id]
  if (!action) {
    return (
      <Page id="detection" title={title}>
        <p class="error">Action not found</p>
        <BackToLink
          title="Action List"
          href={`/action-list?patient=${patient_id}&type=${type}`}
        />
      </Page>
    )
  }

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar color="primary">
          <IonBackButton
            href={`/action-list?patient=${patient_id}&type=${type}`}
            backText={title}
            color="light"
          />
          <ion-title>{action.name}</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="detection">
        <div class="ion-margin ion-text-center">
          <p>{action.desc}</p>
        </div>

        <div
          id="loadingBar"
          class="ion-text-center ion-margin-horizontal"
          style="
            transition: height 0.3s;
            overflow: hidden;
            height: 4rem;
          "
        >
          <p>(Loading script...)</p>
          <ion-progress-bar type="indeterminate"></ion-progress-bar>
        </div>

        <div class="ion-margin">
          <ion-button
            onclick={`toggleWebcam(this)`}
            disabled
            id="toggleWebcamButton"
          >
            Start Camera
          </ion-button>
          <ion-button onclick={`submit(this)`} disabled id="submitButton">
            Upload Result
          </ion-button>

          {
            loadClientPlugin({
              // FIXME the file is 3.60MB, takes some time to load on mobile device
              // TODO cache it
              entryFile: 'dist/client/webcam.js',
              async: true,
              onload: `toggleWebcamButton.disabled = false; loadingBar.style.height = '0%'`,
            }).node
          }
          {Script(/* javascript */ `
          function toggleWebcam(button) {
            submitButton.disabled = true
            if (button.textContent === 'Start Camera') {
              startWebcam({
                status: status_webcam,
                facingMode: 'user',
                video: webcamVideo,
                canvas: webcamCanvas,
                scoreBarIndex: scoreBarIndex,
                onMouthOpenness: (value) => {
                  lip_distance.textContent = 'mouth openness: ' + value.toFixed(2)
                },
                distortDegree: (value) => {
                  mouth.textContent = 'distortion degree: ' + value
                },
                poutDegree: (value) => {
                  poutDegree.textContent = 'pout degree: ' + value
                },
                grinDegree: (value) => {
                  grinDegree.textContent = 'grin degree: ' + value
                },
                action_id: ${action_id},
                onScore: (score) => {
                  scoreSpan.textContent = score.toFixed(2)
                  let min = ${action.min_score}
                  let max = ${action.max_score}
                  let range = max - min
                  let percentage = (score - min) / range
                  if (percentage < 0) percentage = 0
                  if (percentage > 1) percentage = 1
                  scoreBarIndex.style.left = percentage * 100 + '%'
                },
              })
              button.textContent = 'Stop Camera'
            } else {
              let result = stopWebcam()
              button.textContent = 'Start Camera'
              if (result?.session.all_timestamps.length > 0) {
                submitButton.disabled = false
                submitButton.onclick = () => {
                  console.log('submit', result.formData)
                }
              }
            }
          }
        `)}
        </div>

        <p id="status_webcam" class="ion-margin"></p>

        <div class="ion-margin-horizontal">
          Score ({action.min_score} - {action.max_score}):{' '}
          <span id="scoreSpan"></span>
        </div>
        <div id="scoreBar">
          <ion-icon name="triangle" id="scoreBarIndex"></ion-icon>
          <div id="scoreBarBackground"></div>
        </div>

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

        <div class="error ion-margin ion-no-padding">
          <p id="lip_distance" class="ion-margin"></p>
          <p id="mouth" class="ion-margin"></p>
          <p id="poutDegree" class="ion-margin"></p>
          <p id="grinDegree" class="ion-margin"></p>
        </div>
      </ion-content>
      {/* <ion-footer>
        {appIonTabBar}
        {selectIonTab('train')}
      </ion-footer>
      {fitIonFooter} */}
    </>
  )
}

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
    node: <Detection />,
  },
  '/detection/landmarks': {
    title: apiEndpointTitle,
    description: 'Face landmarks from mediapipe',
    node: <Submit />,
  },
} satisfies Routes

export default { routes }
