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
import { Router } from 'express'
import { placeholderForAttachRoutes } from '../components/placeholder.js'
import { toRouteUrl } from '../../url.js'
import formidable, { Formidable } from 'formidable'
import { ServerMessage } from '../../../client/types.js'
import { readFileSync } from 'fs'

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
#apple {
  --size: 0px;
  width: var(--size);
  height: var(--size);
  background-color: #f00;
  border-radius: 50%;
  position: absolute;
  left: 0;
  top: 0;
  transform: translate(-50%, -50%);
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
          <ion-button onclick="toggleCameraDirection(this)">
            <ion-icon name="camera-reverse" slot="start"></ion-icon>
            <span>Front Camera</span>
          </ion-button>
          <ion-button
            onclick="toggleWebcam(this)"
            disabled
            id="toggleCameraButton"
            data-facing-mode="user"
            data-status="stop"
          >
            Start Camera
          </ion-button>
          <div></div>
          <ion-button onclick="submit(this)" disabled id="submitButton">
            Upload Result
          </ion-button>

          {
            loadClientPlugin({
              // FIXME the file is 3.60MB, takes some time to load on mobile device
              // TODO cache it
              entryFile: 'dist/client/webcam.js',
              async: true,
              onload: `toggleCameraButton.disabled = false; loadingBar.style.height = '0%'`,
            }).node
          }
          {Script(/* javascript */ `
          function toggleCameraDirection(button) {
            let mode = toggleCameraButton.dataset.facingMode
            let span = button.querySelector('span')
            if (mode === 'user') {
              span.textContent = 'Back Camera'
              toggleCameraButton.dataset.facingMode = 'environment'
            } else {
              span.textContent = 'Front Camera'
              toggleCameraButton.dataset.facingMode = 'user'
            }
            let status = toggleCameraButton.dataset.status
            if (status === 'start') {
              stopCamera()
              setTimeout(() => {
                startCamera()
              }, 100)
            }
          }
          function toggleWebcam(button) {
            submitButton.disabled = true
            let status = button.dataset.status
            if (status === 'stop') {
              startCamera()
            } else {
              stopCamera()
            }
          }
          function startCamera() {
            toggleCameraButton.dataset.status = 'start'
            toggleCameraButton.textContent = 'Stop Camera'
            submitButton.disabled = true
            startWebcam({
              status: status_webcam,
              facingMode: toggleCameraButton.dataset.facingMode,
              video: webcamVideo,
              canvas: webcamCanvas,
              scoreBarIndex: scoreBarIndex,
              scoreMaxSpan: scoreMaxSpan,
              scoreSpan: scoreSpan,
              apple: apple,
              action_id: ${action_id},
              scoreMin: ${action.min_score},
              scoreMax: ${action.max_score},
              onMouthOpenness: (value) => {
                lip_distance.textContent = 'mouth openness: ' + value.toFixed(2)
              },
              distortDegree: (value) => {
                mouth.textContent = 'distortion degree: ' + value.toFixed(2)
              },
              poutDegree: (value) => {
                poutDegree.textContent = 'pout degree: ' + value.toFixed(2)
              },
              grinDegree: (value) => {
                grinDegree.textContent = 'grin degree: ' + value.toFixed(2)
              },
            })
          }
          function stopCamera() {
            let result = stopWebcam()
            toggleCameraButton.dataset.status = 'stop'
            toggleCameraButton.textContent = 'Start Camera'
            let session = result?.session
            let has_data = session?.all_timestamps.length > 0
            submitButton.disabled = !has_data
            if (!has_data) {
              return
            }
            let score = scoreMaxSpan.textContent
            let startTime = session.all_timestamps[0]
            let endTime = session.all_timestamps[session.all_timestamps.length - 1]
            let duration = endTime - startTime
            submitButton.onclick = async () => {
              let formData = new FormData()
              let type = 'application/octet-stream'
              formData.set('timestamps', new Blob([new Float32Array(session.all_timestamps)], { type }))
              formData.set('face_landmarks', new Blob([new Float32Array(session.all_face_landmarks)], { type }))
              formData.set('face_blendshapes', new Blob([new Float32Array(session.all_face_blendshapes)], { type }))
              formData.set('score', score)
              formData.set('action_id', ${action_id})
              formData.set('patient_id', ${patient_id})
              formData.set('type', '${type}')
              formData.set('duration', duration)
              debugger
              let url = ${toRouteUrl(routes, '/detection/landmarks', { json: true })}
              let res = await fetch(url, {
                method: 'POST',
                body: formData,
              })
              let json = await res.json()
              onServerMessage(json.message)
            }
          }
        `)}
          {loadClientPlugin({ entryFile: 'dist/client/sweetalert.js' }).node}
        </div>

        <p id="status_webcam" class="ion-margin"></p>

        <div class="ion-margin-horizontal">
          Score (max): <span id="scoreMaxSpan"></span>
        </div>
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
          <div id="apple"></div>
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

function attachRoutes(app: Router) {
  let detectionParser = formidable({})
  app.post('/detection/landmarks', async (req, res, next) => {
    let message: ServerMessage
    try {
      let form = new Formidable({})
      let [fields, files] = await form.parse(req)

      function loadFile(field: string) {
        let file = files[field]?.[0].filepath
        if (!file) {
          throw `missing blob field: "${field}"`
        }
        return readFileSync(file)
      }
      function loadField(field: string) {
        let value = fields[field]?.[0]
        if (typeof value === 'string') {
          return value
        }
        throw `missing field: "${field}"`
      }

      let timestamps = loadFile('timestamps')
      let face_landmarks = loadFile('face_landmarks')
      let face_blendshapes = loadFile('face_blendshapes')
      let score_str = loadField('score')
      let action_id = +loadField('action_id')
      let patient_id = +loadField('patient_id')
      let type = loadField('type') as DetectionType
      let duration = +loadField('duration')

      if (score_str === '') {
        throw `missing score`
      }
      let score = +score_str
      if (Number.isNaN(score)) {
        throw `invalid score: "${score_str}"`
      }

      let action = proxy.action[action_id]
      if (!action) {
        throw `action not found: #${action_id}`
      }

      let patient = proxy.patient[patient_id]
      if (!patient) {
        throw `patient not found: #${patient_id}`
      }

      if (type !== 'diagnose' && type !== 'training') {
        throw `invalid detection type: "${type}"`
      }

      if (!duration) {
        throw `invalid duration: "${duration}"`
      }

      proxy.action_perform.push({
        action_id,
        patient_id,
        is_diagnosis: type === 'diagnose',
        is_training: type === 'training',
        submit_time: Date.now(),
        duration,
        timestamps,
        face_landmarks,
        face_blendshapes,
        tongue_landmarks: null,
        score,
      })

      console.dir({ fields, files }, { depth: 20 })
      message = ['eval', `showToast('uploaded result', 'success')`]
    } catch (error) {
      message = ['eval', `showAlert(${JSON.stringify(String(error))}, 'error')`]
    }
    res.json({ message })
  })
}

let routes = {
  '/detection': {
    title: title('Detection'),
    description: 'TODO',
    menuUrl: '/detection',
    node: <Detection />,
  },
  '/detection/landmarks': placeholderForAttachRoutes,
} satisfies Routes

export default { routes, attachRoutes }
