import { o } from '../jsx/jsx.js'
import { find } from 'better-sqlite3-proxy'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext, toExpressContext, WsContext } from '../context.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { Script } from '../components/script.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { proxy } from '../../../db/proxy.js'
import { Page } from '../components/page.js'
import { BackToLink } from '../components/back-to-link.js'
import { getAuthRows, getAuthUserRole } from '../auth/user.js'
import { Router } from 'express'
import { placeholderForAttachRoutes } from '../components/placeholder.js'
import { toRouteUrl } from '../../url.js'
import { Formidable } from 'formidable'
import { ServerMessage } from '../../../client/types.js'
import { existsSync, readFileSync } from 'fs'
import {
  actionListUrl,
  countActionPerform,
  get_date_start_time,
} from './action-list.js'
import { Locale } from '../components/locale.js'
import { formatDailyProgress, progressText } from '../format/progress.js'
import { env } from '../../env.js'
import {
  default_target_score_SD,
  easy_target_score_SD,
  getTrainingPlan,
  hard_target_score_SD,
  medium_target_score_SD,
} from '../store/training.js'
import { StartWebcamArgs } from '../../../client/webcam.js'
import { IonButton } from '../components/ion-button.js'
import { EarlyTerminate, MessageException } from '../../exception.js'
import { MINUTE, SECOND } from '@beenotung/tslib/time.js'
import {
  formatActionDesc,
  getActionDurationSeconds,
  getActionScoreRange,
  reverseStandardScore,
} from '../format/action.js'
import { ActionChart } from '../components/action-chart.js'
import { manageServiceUserListTitle } from '../components/wording.js'
import { showError } from '../components/error.js'
import {
  getActiveActionFormula,
  hasActiveFormula,
} from '../../../client/action-analyser.js'
import { ChartScript } from '../components/chart.js'
import { tongueGameContainer } from '../components/tongue-game.js'
import { profileUrl } from './app-profile.js'
import { storeErrorLog } from '../store/error-log.js'

let dev = env.NODE_ENV == 'development'

let webcamPlugin = loadClientPlugin({
  // FIXME the file is 3.60MB, takes some time to load on mobile device
  // TODO cache it
  entryFile: 'dist/client/webcam.js',
  async: true,
  onload: `cameraStateButton.disabled = false; loadingBar.style.height = '0%'`,
})

let confettiPlugin = loadClientPlugin({
  entryFile: 'dist/client/confetti.js',
  async: true,
})

let sweetalertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})

let style = Style(/* css */ `
#detection {
}
ion-content ion-button {
  font-size: 1.25rem;
}

[data-audio="muted"] #unmutedButton,
[data-audio="unmuted"] #mutedButton {
  display: none;
}

/* the [data-status] is stored in #detection */
[data-status="init"] #submitButton,
[data-status="init"] #webcamVideo {
  display: none;
}

#buttons_webcam ion-button {
  font-size: 1.1rem;
  /* max-width: calc(50% - 0.5rem); */
}

[data-facing-mode="user"] .back-camera {
  display: none;
}
[data-facing-mode="environment"] .front-camera {
  display: none;
}

[data-facing-mode="user"] #webcamOutput {
  transform: scaleX(-1);
}
[data-facing-mode="environment"] #webcamOutput {
  transform: scaleX(1);
}

[data-status="started"] .start-camera {
  display: none;
}

.stop-camera {
  display: none;
}
[data-status="started"] .stop-camera {
  display: initial;
}



[data-status="upload"] .uploading,
[data-status="upload"] .uploaded {
  display: none;
}
[data-status="uploading"] .upload,
[data-status="uploading"] .uploaded {
  display: none;
}
[data-status="uploaded"] .upload,
[data-status="uploaded"] .uploading {
  display: none;
}

[data-status="init"] #scoreMaxContainer,
[data-status="stopped"] #scoreMaxContainer {
  display: none;
}


#cameraStateButton {
  display: initial;
}


[data-status="stopped"] #submitButton {
  display: initial;
}

[data-status="started"] #submitButton,
[data-status="demo"] #submitButton,
[data-status="init"] #submitButton {
  display: none;
}


[data-status="demo"] #demoButton {
  display: initial;
}

[data-status="started"] #demoButton,
[data-status="stopped"] #demoButton {
  display: none;
}


[data-status="init"] #webcamOutput,
[data-status="stopped"] #webcamOutput {
  display: none;
}

[data-status="started"] #webcamOutput,
[data-status="demo"] #webcamOutput {
  display: block;
}


[data-status="init"] #scoreBar,
[data-status="demo"] #scoreBar {
  display: none;
}

[data-status="started"] #scoreBar,
[data-status="stopped"] #scoreBar {
  display: initial;
}

#stats-container {
  display: none;
  padding-left: 1rem;
  padding-right: 1rem;
}

[data-completed="true"][data-status="init"] #stats-container {
  display: block;
}

#scoreBar {
  margin: 0.25rem 1rem;
  --size: 2rem;
}
#scoreBarIndexContainer {
  position: relative;
  height: var(--size);
}
#scoreBarIndex {
  position: absolute;
  font-size: var(--size);
  transform: translateX(-50%);
  top: 0;
}
#scoreBarBackground {
  height: var(--size);
  background: linear-gradient(to right, #f00, #0f0);
}
#webcamVideo {
  border: 1px solid #9b5cff;
  width: 100%;
  height: 40dvh;
}
#webcamOutput canvas {
  border: 1px solid #9b5cff;
  width: 100%;
  height: 40dvh;
  pointer-events: none;
  z-index: 10;
  position: absolute;
  left: 0;
  top: 0;
}
#webcamCanvas {
}
#zoomCanvas {
}
#apple {
  --size: 50px;
  width: var(--size);
  height: var(--size);
  background-image: url('/assets/apple/apple_1.png');
  background-size: contain;
  background-repeat: no-repeat;
  background-color: transparent;
  position: absolute;
  left: 0;
  top: 0;
  transform: translate(-50%, -50%);
}
.jump-shaking {
  animation: jump-shaking 1.25s 1;
  display: inline-block;
}
@keyframes jump-shaking {
  0% { transform: translateX(0) }
  10% { transform: translateY(-9px) }
  20% { transform: translateY(-9px) rotate(17deg) }
  30% { transform: translateY(-9px) rotate(-17deg) }
  40% { transform: translateY(-9px) rotate(17deg) }
  50% { transform: translateY(-9px) rotate(-17deg) }
  60% { transform: translateY(-9px) rotate(17deg) }
  70% { transform: translateY(-9px) rotate(-17deg) }
  80% { transform: translateY(-9px) rotate(17deg) }
  90% { transform: translateY(-9px) rotate(-17deg) }
  100% { transform: translateY(0) rotate(0) }
}
`)

export type DetectionType = 'diagnose' | 'training'

function getNextActionId(args: {
  action_id: number
  service_user_id: number
  type: DetectionType
}): number | null {
  let { service_user_id, type } = args
  for (let action of proxy.action) {
    if (action.id == args.action_id) {
      continue
    }

    if (!hasActiveFormula({ action_name: action.name_en! })) {
      continue
    }

    // for diagnose mode, get next action order by id
    if (type == 'diagnose') {
      if (action.id! > args.action_id) {
        return action.id!
      }
      continue
    }

    // for training mode, get next action that has not completed the training plan
    let actionPerform = countActionPerform({
      service_user_id,
      type,
      action_id: action.id!,
    })
    let train_plan = getTrainingPlan({
      service_user_id,
      action_id: action.id!,
    })
    if (
      train_plan &&
      actionPerform.daily_perform_count < train_plan.times_per_day
    ) {
      return action.id!
    }
  }
  return null
}

function Detection(attrs: { title: string }, context: DynamicContext) {
  let { title } = attrs
  let params = new URLSearchParams(context.routerMatch?.search)
  let service_user_id = +params.get('service_user')!
  let type = params.get('type')! as DetectionType
  let action_id = +params.get('action')!
  let difficulty = params.get('difficulty') as
    | 'easy'
    | 'medium'
    | 'hard'
    | undefined

  if (type !== 'diagnose' && type !== 'training') {
    if (service_user_id) {
      return (
        <Page id="detection" title={title}>
          <p class="error">Invalid detection type</p>
          <BackToLink
            title="Patient Profile"
            href={profileUrl({ service_user: service_user_id })}
          />
        </Page>
      )
    }
    return (
      <Page id="detection" title={title}>
        <p class="error">Invalid detection type</p>
        <BackToLink title="Home Page" href="/" />
      </Page>
    )
  }

  let auth = getAuthRows(context)
  if (!auth.user) {
    return (
      <Page id="detection" title={title}>
        <p class="error">
          <Locale
            en="This page is only available to logged in users."
            zh_hk="此頁面僅限已登入用戶使用。"
            zh_cn="此页面仅限已登录用户使用。"
          />
        </p>
        <IonButton url="/">
          <Locale en="Login" zh_hk="登入" zh_cn="登录" />
        </IonButton>
      </Page>
    )
  }
  let role = getAuthUserRole(context)
  let service_user =
    role === 'clinician'
      ? proxy.service_user[service_user_id]
      : auth.service_user
  if (!service_user) {
    return (
      <Page id="detection" title={title}>
        <p class="error">Service user not found</p>
        <BackToLink title={manageServiceUserListTitle} href="/patient-list" />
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
          href={actionListUrl({ type, service_user: service_user_id })}
        />
      </Page>
    )
  }

  let scoreBarRange = getActionScoreRange(action)

  let formula = getActiveActionFormula({ action_name: action.name_en! })

  let actionPerform = countActionPerform({ service_user_id, type, action_id })

  let train_plan = getTrainingPlan({
    service_user_id,
    action_id,
  })

  let duration_seconds = getActionDurationSeconds({ type })
  if (dev) {
    duration_seconds = 60 * 5
  }

  let targetScore = train_plan
    ? train_plan.target_score
    : reverseStandardScore({ standardScore: default_target_score_SD, action })

  switch (difficulty) {
    case 'easy':
      targetScore = reverseStandardScore({
        standardScore: easy_target_score_SD,
        action,
      })
      break
    case 'medium':
      targetScore = reverseStandardScore({
        standardScore: medium_target_score_SD,
        action,
      })
      break
    case 'hard':
      targetScore = reverseStandardScore({
        standardScore: hard_target_score_SD,
        action,
      })
      break
  }

  let dailyProgress = !train_plan
    ? null
    : formatDailyProgress(
        {
          daily_perform_count: actionPerform.daily_perform_count,
          times_per_day: train_plan.times_per_day,
        },
        context,
      )

  let next_action_id = getNextActionId({
    action_id,
    service_user_id,
    type,
  })
  let next_action_url = next_action_id
    ? detectionUrl({
        service_user: service_user_id,
        type,
        action: next_action_id,
      })
    : null
  let is_completed =
    type === 'training'
      ? !train_plan
        ? true
        : actionPerform.daily_perform_count >= train_plan.times_per_day
      : actionPerform.daily_perform_count >= 1
  let is_next_button_visible = next_action_url && is_completed
  let is_all_finished = is_completed && !next_action_url

  let has_video = existsSync(`public/demo/${action_id}.mp4`)
  let has_image = existsSync(`public/demo/${action_id}.png`)
  let has_demo = has_video || has_image
  let use_poster = !has_video && has_image

  let words: StartWebcamArgs['words'] = {
    remaining: Locale(
      { en: 'Remaining', zh_hk: '剩餘', zh_cn: '剩余' },
      context,
    ),
    seconds: Locale({ en: 's', zh_hk: '秒', zh_cn: '秒' }, context),
    paused: Locale({ en: 'Paused', zh_hk: '已暫停', zh_cn: '已暂停' }, context),
    time_up: Locale(
      { en: "Time's up!", zh_hk: '時間到!', zh_cn: '时间到!' },
      context,
    ),
    no_face: Locale(
      {
        en: 'No face detected',
        zh_hk: '未偵測到面部',
        zh_cn: '未检测到面部',
      },
      context,
    ),
    calibrating: Locale(
      {
        en: 'Calibrating camera...',
        zh_hk: '正在校準鏡頭...',
        zh_cn: '正在校准摄像头...',
      },
      context,
    ),
    detecting: Locale(
      {
        en: 'Detecting from camera...',
        zh_hk: '正在從鏡頭偵測...',
        zh_cn: '正在从摄像头检测...',
      },
      context,
    ),
    loading_facial_models: Locale(
      {
        en: 'Loading facial models...',
        zh_hk: '正在加載面部模型...',
        zh_cn: '正在加载面部模型...',
      },
      context,
    ),
    loading_tongue_model: Locale(
      {
        en: 'Loading tongue model...',
        zh_hk: '正在加載舌頭模型...',
        zh_cn: '正在加载舌头模型...',
      },
      context,
    ),
    loading_jaw_model: Locale(
      {
        en: 'Loading jaw model...',
        zh_hk: '正在加載下顎模型...',
        zh_cn: '正在加载下颚模型...',
      },
      context,
    ),
    getting_video_sizes: Locale(
      {
        en: 'Getting camera resolution...',
        zh_hk: '正在取得鏡頭解析度...',
        zh_cn: '正在取得摄像头分辨率...',
      },
      context,
    ),
    no_canvas: Locale(
      {
        en: '2D canvas not supported',
        zh_hk: '2D 繪圖不支援',
        zh_cn: '2D 绘图不支持',
      },
      context,
    ),
    error_loading_facial_models: Locale(
      {
        en: 'Error loading facial models',
        zh_hk: '加載面部模型時出錯',
        zh_cn: '加载面部模型时出错',
      },
      context,
    ),
    error_loading_tongue_model: Locale(
      {
        en: 'Error loading tongue model',
        zh_hk: '加載舌頭模型時出錯',
        zh_cn: '加载舌头模型时出错',
      },
      context,
    ),
    error_loading_jaw_model: Locale(
      {
        en: 'Error loading jaw model',
        zh_hk: '加載下顎模型時出錯',
        zh_cn: '加载下颚模型时出错',
      },
      context,
    ),
    available_sizes: Locale(
      {
        en: 'Available sizes',
        zh_hk: '可用的解析度',
        zh_cn: '可用的分辨率',
      },
      context,
    ),
    no_available_sizes: Locale(
      {
        en: 'No available video sizes',
        zh_hk: '沒有可用的視頻解析度',
        zh_cn: '没有可用的视频分辨率',
      },
      context,
    ),
    loading_camera: Locale(
      {
        en: 'Loading camera...',
        zh_hk: '正在載入鏡頭...',
        zh_cn: '正在加载摄像头...',
      },
      context,
    ),
    error_getting_video_stream: Locale(
      {
        en: 'Error getting video stream',
        zh_hk: '取得影片時出錯',
        zh_cn: '取得视频时出错',
      },
      context,
    ),
    loading_video: Locale(
      {
        en: 'Loading video...',
        zh_hk: '正在載入影片...',
        zh_cn: '正在加载视频...',
      },
      context,
    ),
    waiting_for_video_to_load: Locale(
      {
        en: 'Waiting for video to load...',
        zh_hk: '等待相機畫面載入...',
        zh_cn: '等待视频画面加载...',
      },
      context,
    ),
    testing_camera: Locale(
      {
        en: 'Testing camera resolution...',
        zh_hk: '正在測試鏡頭解析度...',
        zh_cn: '正在测试摄像头分辨率...',
      },
      context,
    ),
    camera_ready: Locale(
      {
        en: 'Camera ready.',
        zh_hk: '鏡頭準備就緒。',
        zh_cn: '摄像头准备就绪。',
      },
      context,
    ),
    error_in_webcam_loop: Locale(
      {
        en: 'Error in webcam loop',
        zh_hk: '鏡頭循環時出錯',
        zh_cn: '摄像头循环时出错',
      },
      context,
    ),
  }

  let i18n = {
    Front: Locale({ en: 'Front', zh_hk: '前鏡頭', zh_cn: '前摄像头' }, context),
    Back: Locale({ en: 'Back', zh_hk: '後鏡頭', zh_cn: '后摄像头' }, context),
  }

  let diagnosis_report_id =
    find(proxy.diagnosis_report, { service_user_id })?.id ||
    proxy.diagnosis_report.push({
      service_user_id,
      diagnosis_time: Date.now(),
      tongue_strength_score: null,
      tongue_rom_score: null,
      tongue_coordination_score: null,
      jaw_strength_score: null,
      jaw_rom_score: null,
      jaw_coordination_score: null,
      lips_strength_score: null,
      lips_rom_score: null,
      lips_coordination_score: null,
      remark: '',
    })
  let diagnosis_report_action = find(proxy.diagnosis_report_action, {
    diagnosis_report_id,
    action_id,
  })

  let show_score = type === 'diagnose'

  let is_muted = service_user.user!.is_muted

  function formatDifficulty() {
    switch (difficulty) {
      case 'easy':
        return <Locale en="Easy" zh_hk="容易" zh_cn="容易" />
      case 'medium':
        return <Locale en="Medium" zh_hk="中等" zh_cn="中等" />
      case 'hard':
        return <Locale en="Hard" zh_hk="挑戰模式" zh_cn="挑战模式" />
    }
  }

  function difficultyColor() {
    switch (difficulty) {
      case 'easy':
        return 'primary'
      case 'medium':
        return 'warning'
      case 'hard':
        return 'danger'
    }
  }

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar color={difficultyColor()}>
          <IonBackButton
            href={actionListUrl({ type, service_user: service_user_id })}
            backText={title}
            color="light"
          />
          <ion-title>
            <Locale
              en={action.name_en}
              zh_hk={action.name_zh_hk}
              zh_cn={action.name_zh_cn}
            />
            {difficulty ? <> ({formatDifficulty()})</> : null}
          </ion-title>
          <ion-buttons
            slot="end"
            data-audio={is_muted ? 'muted' : 'unmuted'}
            data-user={auth.user.id}
          >
            <ion-button id="mutedButton" onclick="toggleMute(event, 'unmute')">
              <ion-icon slot="icon-only" name="volume-mute"></ion-icon>
            </ion-button>
            <ion-button id="unmutedButton" onclick="toggleMute(event, 'mute')">
              <ion-icon slot="icon-only" name="volume-high"></ion-icon>
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
      </ion-header>
      <ion-content
        id="detection"
        data-facing-mode="user"
        data-completed={is_completed ? 'true' : 'false'}
        data-status="init"
      >
        {type === 'diagnose' ? (
          <>
            <ion-item>
              <ion-textarea
                label={Locale(
                  {
                    en: 'Remark',
                    zh_hk: '備註',
                    zh_cn: '备注',
                  },
                  context,
                )}
                label-placement="floating"
                auto-grow
                value={diagnosis_report_action?.remark}
                id="remarkInput"
                oninput="updateRemarkMessage()"
              ></ion-textarea>
            </ion-item>
            <p class="ion-margin" id="remarkMessage">
              <Locale
                en="Edits will be saved automatically."
                zh_hk="自動保存備註 ..."
                zh_cn="自动保存备注 ..."
              />
            </p>
            {Script(/* javascript */ `
            var updateRemarkMessageTimeout
            function updateRemarkMessage() {
              if (updateRemarkMessageTimeout) {
                clearTimeout(updateRemarkMessageTimeout)
              }
              remarkMessage.textContent = ''
              updateRemarkMessageTimeout = setTimeout(() => {
                remarkMessage.textContent = 'Saving remark ...'
                emit('/detection/remark', {
                  diagnosis_report_id: ${diagnosis_report_id},
                  action_id: ${action_id},
                  remark: remarkInput.value,
                })
              }, 800)
            }
            `)}
          </>
        ) : null}

        <p
          class="ion-margin-horizontal"
          style="
            font-size: 1.5rem;
            margin-bottom: 0.5rem;
          "
        >
          {formatActionDesc({ type, action, context })}
        </p>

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

        <div
          id="buttons_webcam"
          class="ion-margin"
          style="
            width: fit-content;
            margin: 0 auto;
          "
        >
          <div style="display: flex; align-items: center;">
            <ion-loading
              style="font-size: 1.4rem;"
              message={Locale(
                {
                  en: 'Uploading... Keep the app open',
                  zh_hk: '上傳中... 請保持應用程式開啟',
                  zh_cn: '上传中... 请保持应用程式开启',
                },
                context,
              )}
            ></ion-loading>

            <p style="margin-right: 10px; font-size: 1.5em;">
              <span>
                <Locale en="Camera: " zh_hk="相機: " zh_cn="相机: " />
              </span>
              <span id="cameraStatus">{i18n.Front}</span>
            </p>
            <ion-button
              onclick="toggleCameraDirection()"
              id="cameraDirectionButton"
            >
              <ion-icon name="repeat-outline" slot="start"></ion-icon>
              <span>
                {' '}
                <span>
                  <Locale en="Switch" zh_hk="切換" zh_cn="转变" />
                </span>
              </span>
            </ion-button>
          </div>

          <div style="display: flex; align-items: center;">
            <ion-button
              onclick="toggleWebcam(this)"
              disabled
              id="cameraStateButton"
              data-status="stop"
            >
              <ion-icon
                name="play"
                class="start-camera"
                slot="start"
              ></ion-icon>
              <ion-icon name="stop" class="stop-camera" slot="start"></ion-icon>
              <span class="start-camera">
                {type === 'training' ? (
                  <Locale
                    en="Start Training"
                    zh_hk="開始練習"
                    zh_cn="开始练习"
                  />
                ) : (
                  <Locale
                    en="Start Assessment"
                    zh_hk="開始評估"
                    zh_cn="开始评估"
                  />
                )}
              </span>
              <span class="stop-camera">
                {type === 'training' ? (
                  <Locale en="End Training" zh_hk="結束練習" zh_cn="结束练习" />
                ) : (
                  <Locale
                    en="End Assessment"
                    zh_hk="結束評估"
                    zh_cn="结束评估"
                  />
                )}
              </span>
            </ion-button>
            <div></div>
            <ion-button
              onclick="submit(this)"
              disabled
              id="submitButton"
              data-status="upload"
            >
              <ion-icon name="cloud-upload" slot="start"></ion-icon>
              <span class="upload">
                <Locale en="Upload" zh_hk="上傳結果" zh_cn="上传结果" />
              </span>
              <span class="uploading">
                <Locale en="Uploading..." zh_hk="上傳中..." zh_cn="上传中..." />
              </span>
              <span class="uploaded">
                <Locale
                  en="Uploaded Result"
                  zh_hk="已上傳結果"
                  zh_cn="已上传结果"
                />
              </span>
            </ion-button>
            <ion-button
              onclick="playDemo()"
              id="demoButton"
              hidden={has_demo ? undefined : ''}
            >
              <ion-icon name="videocam" slot="start"></ion-icon>
              <span>
                <Locale en="Demo" zh_hk="示範" zh_cn="示范" />
              </span>
            </ion-button>
          </div>

          {webcamPlugin.node}
          {confettiPlugin.node}
          {sweetalertPlugin.node}
          {Script(/* javascript */ `
          setStatus('init')

          function toggleMute(event, action) {
            let button = event.currentTarget
            let user_id = button.closest('[data-user]').dataset.user
            emit('/user/'+ action, { user_id })
          }

          function playDemo() {
            setStatus('demo')
            if (${use_poster}) {
              if (webcamVideo.srcObject) {
                resetCamera()
                webcamVideo.srcObject = null
              }
              webcamVideo.poster = '/demo/${action_id}.png'
              return
            }
            if (webcamVideo.src && !webcamVideo.paused) {
              webcamVideo.pause()
              return
            }
            resetCamera()
            webcamVideo.srcObject = null
            webcamVideo.src = '/demo/${action_id}.mp4'
            webcamVideo.muted = false
            webcamVideo.controls = true
            webcamVideo.play()
          }

          
          function toggleCameraDirection() {
              let mode = detection.dataset.facingMode;
              if (mode === 'user') {
                  detection.dataset.facingMode = 'environment';
              } else {
                  detection.dataset.facingMode = 'user';
              }
              updateCameraStatus();
          }

          function updateCameraStatus() {
              let mode = detection.dataset.facingMode;
              document.getElementById('cameraStatus').textContent = mode === 'user' ? '${i18n.Front}' : '${i18n.Back}';
          }

          function setStatus(status) {
            detection.dataset.status = status
          }

          function getStatus() {
            return detection.dataset.status
          }

          function toggleWebcam(button) {
            let performProgressSpan = document.getElementById('performProgressSpan')
            performProgressSpan?.classList.remove('jump-shaking')
            let status = getStatus()
            if (status == "started") {
              status_webcam.textContent = '${words.paused}'
              stopCamera()
            } else {
              startCamera()
            }
          }
          function getArgs() {
            let args = {
              type: '${type}',
              status: status_webcam,
              loadingHint: loadingHint,
              facingMode: detection.dataset.facingMode,
              video: webcamVideo,
              canvas: webcamCanvas,
              zoomCanvas: zoomCanvas,
              scoreBarIndex: scoreBarIndex,
              scoreMaxSpan: scoreMaxSpan,
              scoreSpan: scoreSpan,
              apple: apple,
              action_name: '${action.name_en}',
              /* TODO support loading more models if needed when switch to next action */
              load_tongue: ${formula.is_tongue},
              load_jaw: ${formula.is_jaw},
              scoreMin: ${scoreBarRange.min},
              scoreMax: ${scoreBarRange.max},
              scoreMean: ${action.score_mean},
              scoreDeviation: ${action.score_deviation},
              targetScore: ${targetScore},
              // TODO use duration from action
              duration: ${duration_seconds * SECOND},
              words: ${JSON.stringify(words)},
              onFinish: result => {
                stopCamera()
                onFinish(result)
                submitButton.onclick()
              },
            }
            return args
          }
          // auto load the models when enter this page
          function autoLoadModels() {
            if (typeof loadModels !== 'function') {
              setTimeout(autoLoadModels, 500)
              return
            }
            let args = getArgs()
            loadModels(args)
          }
          // FIXME do not not auto load the models for now, as it will freeze the UI
          // autoLoadModels()
          function resetCamera() {
            let args = getArgs()
            resetWebcam(args)
            return args
          }
          function startCamera() {
            setStatus('started')
            webcamVideo.removeAttribute('src')
            webcamVideo.removeAttribute('poster')
            let args = resetCamera()
            buttons_webcam.scrollIntoView({ behavior: 'smooth', block: 'start' })
            startWebcam(args)
          }
          function stopCamera() {
            let result = stopWebcam()
            setStatus('stopped')
            onFinish(result)
          }
          function onFinish(result) {
            setStatus('stopped')
            const uploadButton = document.getElementById('submitButton');
            scoreSpan.textContent = scoreMaxSpan.textContent
            
            let session = result?.session
            let has_data = session?.all_timestamps.length > 0
            submitButton.disabled = !has_data
            console.log({has_data})
            if (!has_data) {
              return
            }
            let score = +scoreMaxSpan.dataset.rawScore
            let min = ${scoreBarRange.min}
            let max = ${scoreBarRange.max}
            let left = (score - min) / (max - min) * 100
            scoreBarIndex.style.left = left + '%'
            let startTime = session.all_timestamps[0]
            let endTime = session.all_timestamps[session.all_timestamps.length - 1]
            let duration = endTime - startTime
            submitButton.onclick = () => {
              submitButton.disabled = true
              // TODO show loading popup
              const loadingPopup = document.querySelector('ion-loading');
              loadingPopup.present();

              let formData = new FormData()
              let type = 'application/octet-stream'
              formData.set('timestamps', new Blob([new Float32Array(session.all_timestamps)], { type }))
              formData.set('face_landmarks', new Blob([new Float32Array(session.all_face_landmarks)], { type }))
              formData.set('face_blendshapes', new Blob([new Float32Array(session.all_face_blendshapes)], { type }))
              formData.set('score', score)
              formData.set('action_id', ${action_id})
              formData.set('service_user_id', ${service_user_id})
              formData.set('type', '${type}')
              formData.set('duration', duration)
              let url = ${toRouteUrl(routes, '/detection/landmarks', { json: true })}
              fetch_json(url, {
                method: 'POST',
                body: formData,
                title: 'upload detection landmarks',
              }).then(json => {
                submitButton.disabled = false
                if (!json.error && !JSON.stringify(json).match(/error/i)) {
                  setStatus('init')
                }
                loadingPopup.dismiss();
              })
            }
          }
        `)}

          <audio
            id="successAudio"
            src="/audio/success-sound.mp3"
            hidden
          ></audio>
        </div>

        <div class="ion-margin">
          <span id="status_webcam"></span>
        </div>

        <div class="ion-text-center" id="loadingHint">
          <p style="font-size: 1.2rem;">
            <Locale
              en="First time usage may take longer time to load, please be patient."
              zh_hk="初次使用需要較長時間載入，請耐心等候。"
              zh_cn="初次使用需要较长时间载入，请耐心等候。"
            />
            <br />
            <Locale
              en="If loading fails, please click the reload button."
              zh_hk="如果載入失敗，請重新按「重新載入」"
              zh_cn="如果载入失败，请重新按「重新载入」"
            />
          </p>
          <ion-button onclick="location.reload()">
            <ion-icon name="refresh" slot="start"></ion-icon>
            <span>
              <Locale en="Reload" zh_hk="重新載入" zh_cn="重新加载" />
            </span>
          </ion-button>
        </div>

        <div
          class="ion-margin-horizontal"
          id="scoreMaxContainer"
          hidden={show_score ? undefined : ''}
        >
          <Locale en="Max Score" zh_hk="最高參考值" zh_cn="最高参照值" />:{' '}
          <span id="scoreMaxSpan"></span>
        </div>
        <div class="ion-margin-horizontal" hidden={show_score ? undefined : ''}>
          <Locale en="Reference Score" zh_hk="參考值" zh_cn="参照值" />:{' '}
          <span id="scoreSpan"></span>
        </div>
        <div id="scoreBar">
          <div id="scoreBarBackground"></div>
          <div id="scoreBarIndexContainer">
            <ion-icon name="triangle" id="scoreBarIndex"></ion-icon>
          </div>
        </div>

        <div style="position: relative; text-align: center" id="webcamOutput">
          <video id="webcamVideo" muted playsinline></video>
          <canvas id="webcamCanvas"></canvas>
          <canvas id="zoomCanvas"></canvas>
          <div id="apple"></div>
          {tongueGameContainer}
        </div>

        {type == 'training' ? (
          <>
            <div id="stats-container">
              {ChartScript}
              <ActionChart
                service_user_id={service_user_id}
                action_id={action_id}
              />
            </div>
          </>
        ) : null}

        <ion-button
          id="nextButton"
          onclick="emitHref(event)"
          href={next_action_url}
          expand="block"
          class="ion-margin-top"
          color="primary"
          shape="round"
          style="font-size: 1.25rem; margin-bottom: 1.2rem; margin-left: 1.2rem; margin-right: 1.2rem"
          hidden={is_next_button_visible ? undefined : ''}
        >
          <ion-icon name="play-outline" slot="start"></ion-icon>
          <span>
            {type == 'diagnose' ? (
              <Locale en="Next Item" zh_hk="下一個項目" zh_cn="下一个项目" />
            ) : (
              <Locale
                en="Next Exercise"
                zh_hk="下一個練習"
                zh_cn="下一个练习"
              />
            )}
          </span>
        </ion-button>

        <div id="finishedAllMessage" hidden={is_all_finished ? undefined : ''}>
          <p style="font-size: 1.5rem;">
            {type === 'diagnose' ? (
              <Locale
                en="You have completed all assessments"
                zh_hk="你已完成所有評估"
                zh_cn="你已完成所有评估"
              />
            ) : (
              <Locale
                en="You have completed all exercises"
                zh_hk="你已完成所有練習"
                zh_cn="你已完成所有练习"
              />
            )}
          </p>
          <IonButton
            color="primary"
            class="ion-margin-top"
            style="font-size: 1.25rem; ; margin-bottom: 1.2rem; margin-left: 1.2rem; margin-right: 1.2rem"
            expand="block"
            shape="round"
            is-back
            url={actionListUrl({ type, service_user: service_user_id })}
          >
            <ion-icon name="arrow-undo-outline" slot="start"></ion-icon>
            {type === 'diagnose' ? (
              <Locale
                en="Back to Assessment List"
                zh_hk="返回評估列表"
                zh_cn="返回评估列表"
              />
            ) : (
              <Locale
                en="Back to Exercise List"
                zh_hk="返回練習列表"
                zh_cn="返回练习列表"
              />
            )}
          </IonButton>
        </div>

        {type === 'training' ? (
          <div
            class="ion-margin-horizontal ion-text-center"
            style="font-size: 1.5rem"
          >
            <span id="performProgressSpan">{dailyProgress?.text || '-'}</span>
            <ion-progress-bar
              id="performProgressBar"
              style="margin-top: 0.25rem"
              value={
                !train_plan?.times_per_day
                  ? 1
                  : actionPerform.daily_perform_count / train_plan.times_per_day
              }
              color={dailyProgress?.daily_completed ? 'success' : 'primary'}
            ></ion-progress-bar>
            <style id="progressStyle">
              {is_completed ? <>{finishStyle}</> : null}
            </style>
          </div>
        ) : null}

        <div style="height: 3rem"></div>
      </ion-content>
    </>
  )
}

let finishStyle = /* css */ `
:root {
  --ion-color-primary: oklab(40.1% -1.1143 0.045);
	--ion-color-primary: #009b40;
	--ion-color-primary-rgb: 0,155,64;
	--ion-color-primary-contrast: #ffffff;
	--ion-color-primary-contrast-rgb: 255,255,255;
	--ion-color-primary-shade: #008838;
	--ion-color-primary-tint: #1aa553;
}

#nextButton {
  --ion-color-primary: #803de5;
  --ion-color-primary-rgb: 128, 61, 229;
  --ion-color-primary-contrast: #ffffff;
  --ion-color-primary-contrast-rgb: 255, 255, 255;
  --ion-color-primary-shade: #7136ca;
  --ion-color-primary-tint: #8d50e8;
}
`

function UpdateRemark(attrs: {}, context: WsContext) {
  try {
    // TODO access control checking
    let { diagnosis_report_id, action_id, remark } = context.args![0] as any
    if (!(diagnosis_report_id in proxy.diagnosis_report)) {
      throw `Error: assessment report not found: #${diagnosis_report_id}`
    }
    if (!(action_id in proxy.action)) {
      throw `Error: action not found: #${action_id}`
    }
    let report = find(proxy.diagnosis_report_action, {
      diagnosis_report_id,
      action_id,
    })
    if (report) {
      report.remark = remark
    } else {
      proxy.diagnosis_report_action.push({
        diagnosis_report_id,
        action_id,
        remark,
      })
    }
    throw 'Saved action remark.'
  } catch (error) {
    throw new MessageException(['update-text', '#remarkMessage', String(error)])
  }
}

function attachRoutes(app: Router) {
  let url = '/detection/landmarks' satisfies keyof typeof routes
  app.post(url, async (req, res, next) => {
    let context = toExpressContext(req, res, next)
    // await new Promise(resolve => setTimeout(resolve, 3000))
    let messages: ServerMessage[] = []
    try {
      console.log(req.headers)
      let form = new Formidable({ maxFieldsSize: 1 })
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
      let service_user_id = +loadField('service_user_id')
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

      let service_user = proxy.service_user[service_user_id]
      if (!service_user) {
        throw `patient not found: #${service_user_id}`
      }

      if (type !== 'diagnose' && type !== 'training') {
        throw `invalid detection type: "${type}"`
      }

      if (!duration) {
        throw `invalid duration: "${duration}"`
      }

      let train_times = getTrainingPlan({
        service_user_id,
        action_id,
      })

      proxy.action_perform.push({
        action_id,
        service_user_id,
        is_diagnosis: type === 'diagnose',
        is_training: type === 'training',
        submit_time: Date.now(),
        duration,
        timestamps,
        face_landmarks,
        face_blendshapes,
        tongue_landmarks: null,
        score,
        is_final: null,
      })

      // let msg = Locale(
      //   {
      //     en: 'Uploaded successfully',
      //     zh_hk: '上傳結果成功',
      //     zh_cn: '上传结果成功',
      //   },
      //   context,
      // )
      // messages.push([
      //   'eval',
      //   `showToast(${JSON.stringify(msg)}, 'success', 'center')`,
      // ])
      messages.push(['update-props', '#submitButton', { disabled: true }])

      if (type === 'training') {
        let train_plan = getTrainingPlan({
          service_user_id,
          action_id,
        })
        let actionPerform = countActionPerform({
          service_user_id,
          type: 'training',
          action_id,
        })
        let dailyProgress = !train_plan
          ? null
          : formatDailyProgress(
              {
                daily_perform_count: actionPerform.daily_perform_count,
                times_per_day: train_plan.times_per_day,
              },
              context,
            )
        messages.push([
          'update-text',
          '#performProgressSpan',
          dailyProgress?.text || '-',
        ])
        messages.push([
          'update-props',
          '#performProgressBar',
          {
            value: !train_plan?.times_per_day
              ? 1
              : actionPerform.daily_perform_count / train_plan.times_per_day,
            color: dailyProgress?.daily_completed ? 'success' : 'primary',
          },
        ])
        messages.push(['add-class', '#performProgressSpan', 'jump-shaking'])
        messages.push([
          'eval',
          dailyProgress?.daily_completed ? `fireEmoji()` : `fireConfetti(200)`,
        ])
        if (dailyProgress?.daily_completed) {
          messages.push([
            'eval',
            `progressStyle.innerHTML = ${JSON.stringify(finishStyle)}`,
          ])
          let next_action_id = getNextActionId({
            action_id,
            service_user_id,
            type,
          })
          messages.push([
            'update-attrs',
            `[data-completed]`,
            { 'data-completed': 'true' },
          ])
          messages.push([
            'update-props',
            next_action_id ? '#nextButton' : '#finishedAllMessage',
            { hidden: false },
          ])
        }

        let is_muted = service_user.user!.is_muted
        if (!is_muted) {
          console.log('to play audio')
          messages.push(['eval', 'successAudio.play()'])
        }
      }
    } catch (error) {
      storeErrorLog(
        {
          title: 'store detection landmarks',
          error,
          client_url: req.headers.referer!,
          api_url: url,
          timestamp: Date.now(),
        },
        context,
      )
      messages.push(showError(error))
    }
    res.json({ message: ['batch', messages] })
  })
}

function Mute(attrs: {}, context: WsContext) {
  let { user_id } = context.args?.[0] as any
  let user = proxy.user[user_id]
  if (!user) {
    throw 'Please specify user id'
  }
  user.is_muted = true
  throw new MessageException([
    'update-attrs',
    '[data-audio]',
    { 'data-audio': 'muted' },
  ])
}

function Unmute(attrs: {}, context: WsContext) {
  let { user_id } = context.args?.[0] as any
  let user = proxy.user[user_id]
  if (!user) {
    throw 'Please specify user id'
  }
  user.is_muted = false
  throw new MessageException([
    'update-attrs',
    '[data-audio]',
    { 'data-audio': 'unmuted' },
  ])
}

let routes = {
  '/detection': {
    resolve(context) {
      let params = new URLSearchParams(context.routerMatch?.search)
      let type = params.get('type')! as DetectionType
      let t =
        type === 'diagnose'
          ? Locale({ en: 'Assessment', zh_hk: '評估', zh_cn: '评估' }, context)
          : Locale({ en: 'Training', zh_hk: '訓練', zh_cn: '训练' }, context)
      return {
        title: title(t),
        description: 'detect with facial AI',
        node: <Detection title={t} />,
      }
    },
  },
  '/detection/remark': {
    title: apiEndpointTitle,
    description: 'update per-action remark in assessment report',
    node: <UpdateRemark />,
  },
  '/detection/landmarks': placeholderForAttachRoutes,
  '/user/mute': {
    title: apiEndpointTitle,
    description: 'mute training audio',
    node: <Mute />,
  },
  '/user/unmute': {
    title: apiEndpointTitle,
    description: 'unmute training audio',
    node: <Unmute />,
  },
} satisfies Routes

export function detectionUrl(query: {
  service_user: number
  action: number
  type: DetectionType
}) {
  return toRouteUrl(routes, '/detection', { query })
}

export default { routes, attachRoutes }
