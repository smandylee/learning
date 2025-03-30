import { FaceLandmarker, DrawingUtils } from '@mediapipe/tasks-vision'
import { checkVersion, registerDevice } from './api/device'
import {
  addNewAction,
  deleteAction,
  getActions,
  getActionSnapshots,
  GetActionsOutput,
  getActionsWithScore,
  GetActionsWithScoreOutput,
  getCompletedActionIds,
  GetCompletedActionIdsOutput,
  markActionSampleFinal,
  markActionSampleVideoWrong,
  submitActionAbort,
  updateAction,
  updateActionSampleRemark,
  updateSampleActionScoreAccuracy,
  updateSampleFaceLandmarkAccuracy,
} from './api/action'
import { UploadedFile, uploadFiles } from './api/upload-files'
import {
  getSamplerFormStatus,
  checkSamplerCode,
  getOhip14Form,
  getEat10Form,
  getSamplerDemographicForm,
  getSamplerList,
  getSamplerA2Form,
  getSamplerS1Form,
  getSamplerS2Form,
  getSamplerS3Form,
  saveOhip14Form,
  saveEat10Form,
  saveSamplerDemographic,
  saveSamplerA2Form,
  saveSamplerS1Form,
  saveSamplerS2Form,
  SaveSamplerS2FormInput,
  saveSamplerS3Form,
  getSamplerTomForm,
  GetSamplerTomFormOutput,
  saveSamplerTomForm,
  SaveSamplerTomFormInput,
  saveSamplerS8Form,
  getSamplerS8Form,
  SaveSamplerS8FormInput,
  getSamplerB3Form,
  saveSamplerB3Form,
  getSamplerC3Form,
  saveSamplerC3Form,
  getSamplerC4Form,
  saveSamplerC4Form,
  saveSamplerD2Form,
  getSamplerD2Form,
  SaveSamplerD2FormInput,
  getAllFormProgress,
} from './api/sampler'
import {
  fileToBase64String,
  selectFile,
  selectVideo,
} from '@beenotung/tslib/file'
import { checkAdminPassword } from './api/auth'
import { client_version } from './client-version'
import { showError, showInfoToast } from './alert'
import { VideoRow, VideoStorage, videoStoragePromise } from './storage'
import { uploadVideoRow } from './upload-buffer'
import { querySelector } from './ui'
import { getDiskSpace } from './api/disk'
import { format_byte } from '@beenotung/tslib/format'
import {
  button,
  details,
  div,
  fragment,
  h2,
  hr,
  input,
  label,
  li,
  option,
  p,
  select,
  span,
  summary,
  table,
  tbody,
  td,
  text,
  th,
  thead,
  tr,
  ul,
} from 'dom-proxy'
import { submitError } from './error'
import { getAvailableVideoSizes, Size } from './camera-size'
import {
  detectFaceLandmarks,
  drawFaceLandmarks,
  drawMediapipeJawLandmarks,
  drawMediapipeMouthLandmarks,
} from './face-landmarker'
import { checkWord, CheckWordOutput, getWords } from './api/word'
import './video-analyser'
import './confidence-analyser'
// import './audio-analyser'
import {
  deleteEMGSample,
  getsEMGTypes,
  getUploadedEMGSamples,
  updateEMGSampleActionType,
  uploadEMGSample,
} from './api/sEMG'
import { parse_sEMG_file, parse_sEMG_filename } from './sEMG-parser'
import { getWordReadingActions, getWordReadingSamples } from './api/wordReading'
import { createFaceLandmarksCanvas } from './canvas'
import {
  getFaceLandmarker,
  getJawLandmarker,
  getTongueLandmarker,
} from './singleton'
import {
  ActionContext,
  actionContextToPixelUnit,
  ActionFormula,
  drawActionFormula,
  lookupActionFormula,
} from './action-analyser'
import {
  detectTongueLandmarks,
  drawTongueLandmarks,
  TongueLandmarkerResult,
} from './tongue-landmarker'
import {
  analysisDDKByTimeDomain,
  decodeAudio,
  drawSpectrogram,
  getAudioProfile,
  getMonoAudioData,
} from './audio'
import {
  detectJawLandmarks,
  drawJawLandmarks,
  JawLandmarkerResult,
} from './jaw-landmarker'
import {
  getDDKActionList,
  getDDKSampleList,
  GetDDKSampleListOutput,
  saveDDKSample,
} from './api/ddk'

let is_local = location.hostname.includes('localhost')
let dev_formula_version = 't1'
let is_dev_formula = is_local
is_dev_formula = false

let device_id_promise = autoLoadDeviceToken()

let admin_password = new URLSearchParams(location.search).get('admin')

document.body.classList.add('non-admin')
device_id_promise.then(async () => {
  if (!admin_password) return

  let json = await checkAdminPassword({ body: { password: admin_password } })
  if (json.matched) {
    document.body.classList.remove('non-admin')
  }
})

window.addEventListener('error', async event => {
  try {
    await device_id_promise
    let error = event.error || {}
    error.stack ||= JSON.stringify({
      colno: event.colno,
      filename: event.filename,
      lineno: event.lineno,
    })
    showError({
      title: 'Error',
      message: String(error),
    })
    await submitError(error)
  } catch (error) {
    setStatusMessage(String(error))
  }
})

async function autoLoadDeviceToken(): Promise<string> {
  let token = localStorage.getItem('token')!
  if (token) {
    return token
  }
  try {
    let json = await registerDevice({
      body: { user_agent: navigator.userAgent },
    })
    localStorage.setItem('token', json.device_token.toString())
    return json.device_token
  } catch (error) {
    setStatusMessage(String(error))
    throw error
  }
}

let video = querySelector('#camVideo') as HTMLVideoElement
let devContainer = querySelector('#devContainer') as HTMLElement
let scoreAnalysisBtn = querySelector('#scoreAnalysisBtn') as HTMLButtonElement
let checkDDKBtn = querySelector('#checkDDKBtn') as HTMLButtonElement
let wordReadingBtn = querySelector('#wordReadingBtn') as HTMLButtonElement
let sEMGBtn = querySelector('#sEMGBtn') as HTMLButtonElement
let checkVersionBtn = querySelector('#checkVersionBtn') as HTMLButtonElement
let formProgressBtn = querySelector('#formProgressBtn') as HTMLButtonElement
let checkSpaceBtn = querySelector('#checkSpaceBtn') as HTMLButtonElement
let devBtn = querySelector('#devBtn') as HTMLButtonElement
let samplerBtn = querySelector('#samplerBtn') as HTMLButtonElement
let startBtn = querySelector('#startBtn') as HTMLButtonElement
let finishBtn = querySelector('#finishBtn') as HTMLButtonElement
let cancelBtn = querySelector('#cancelBtn') as HTMLButtonElement
let actionContainer = querySelector('#actionContainer') as HTMLElement
let countDownContainer = querySelector('#countDownContainer') as HTMLElement
let statusMessageContainer = querySelector(
  '#statusMessageContainer',
) as HTMLElement
let globalActionName = querySelector('#actionName') as HTMLElement
let globalActionDesc = querySelector('#actionDesc') as HTMLElement
let samplerInput = querySelector('#samplerInput') as HTMLInputElement
let boxContainer = querySelector('.boxContainer') as HTMLElement
let boundingBoxMessage = querySelector('#boundingBoxMessage') as HTMLDivElement
let canvas = querySelector('#output_canvas') as HTMLCanvasElement
let countDown = querySelector('.countDown') as HTMLElement
let statusMessage = querySelector('#statusMessage') as HTMLElement
let selectVideosBtn = querySelector('#selectVideosBtn') as HTMLButtonElement
let samplerDialog = querySelector('#samplerDialog') as HTMLDialogElement
let checkDDKDialog = querySelector('#checkDDKDialog') as HTMLDialogElement
let wordReadingDialog = querySelector('#wordReadingDialog') as HTMLDialogElement
let sEMGDialog = querySelector('#sEMGDialog') as HTMLDialogElement
let scoreAnalysisDialog = querySelector(
  '#scoreAnalysisDialog',
) as HTMLDialogElement
let scorePlotDialog = querySelector('#scorePlotDialog') as HTMLDialogElement
let devDialog = querySelector('#devDialog') as HTMLDialogElement
let actionDialog = querySelector('#actionDialog') as HTMLDialogElement
let editActionsBtn = querySelector('#editActionsBtn') as HTMLButtonElement
let cardGroupList = querySelector('.card-group-list') as HTMLElement
let cameraControlBtn = querySelector('#cameraControlBtn') as HTMLButtonElement
let selectFileBtn = querySelector('#selectFileBtn') as HTMLButtonElement
let uploadFileBtn = querySelector('#uploadFileBtn') as HTMLButtonElement
let audio = querySelector('#audio-player') as HTMLAudioElement
let prevBtn = querySelector('#prevBtn') as HTMLButtonElement
let nextBtn = querySelector('#nextBtn') as HTMLButtonElement
let systemDiv = querySelector('#systemDiv')
let sEMGExistingDiv = querySelector('#sEMGExistingDiv')
let sEMGUploadDiv = querySelector('#sEMGUploadDiv')
let sEMGUploadInput = querySelector('#sEMGUploadInput') as HTMLInputElement
let samplerList = querySelector('#samplerList')
let samplerListSearch = querySelector('#samplerListSearch') as HTMLInputElement
let animalDataList = querySelector('#animalDataList') as HTMLDataListElement
let fruitDataList = querySelector('#fruitDataList') as HTMLDataListElement
let transportDataList = querySelector(
  '#transportDataList',
) as HTMLDataListElement
let checkDDKActionList = querySelector(
  '.check-ddk--action-list',
) as HTMLDivElement
let checkDDKActionItemTemplate = querySelector(
  '.check-ddk--action-item',
  checkDDKActionList,
) as HTMLDivElement
let checkDDKTableBody = querySelector('.check-ddk--container tbody')
let checkDDKTableRowTemplate = querySelector('tr', checkDDKTableBody)
let wordReadingDetails = querySelector(
  '#wordReadingDetails',
) as HTMLDetailsElement
let wordReadingWordList = querySelector('.word-reading--word-list')
let wordSelectIcon = querySelector('.wordSelectIcon')
let wordReadingSamplerList = querySelector('#wordReadingDialog .sampler--list')
let wordReadingSamplerItemTemplate = querySelector(
  '#wordReadingDialog .sampler--item',
)
let wordReadingWordItemTemplate = querySelector('.word-reading--word-item')
let demographicFormTemplate = querySelector<HTMLTemplateElement>(
  'template[data-form="demographicForm"]',
)
let ohip14FieldTemplate = querySelector<HTMLDivElement>('.ohip14Form .field')
ohip14FieldTemplate.remove()

let eat10FieldTemplate = querySelector<HTMLDivElement>('.eat10Form .field')
eat10FieldTemplate.remove()

let tomFieldTemplate = querySelector<HTMLDivElement>(
  '.tomForm .fieldList .field',
)
tomFieldTemplate.remove()

let cardListGroupItemTemplate = querySelector('.card-group-item', cardGroupList)
let cardTemplate = querySelector('.card', cardListGroupItemTemplate)

let samplerItemTemplate = querySelector('.sampler-item')

let multiInputItemTemplate = querySelector(
  '.input-items .inline-label',
  samplerItemTemplate,
)
patchButton(
  querySelector<HTMLButtonElement>('.add-item-btn', multiInputItemTemplate),
  'small',
)
patchButton(
  querySelector<HTMLButtonElement>('.remove-item-btn', multiInputItemTemplate),
  'small',
)
multiInputItemTemplate.remove()

for (let saveBtn of samplerItemTemplate.querySelectorAll<HTMLButtonElement>(
  '.sampler-item--save-btn',
)) {
  setButtonText(saveBtn, 'Loading...')
  saveBtn.disabled = true
}

samplerItemTemplate.remove()

samplerInput.value = localStorage.getItem('sampler') || ''

startBtn.disabled = true

type SelectedAction = GetActionsOutput['actions'][number]

let selectedCategory: null | string = null
let selectedAction: null | SelectedAction = null
let actions_list: Action[] = []

type Action = GetActionsOutput['actions'][number]

type ActionGroup = {
  category: string
  actions: Action[]
}

prevBtn.addEventListener('click', () => {
  let index = actions_list.findIndex(action => selectedAction?.id == action.id)
  selectAction(actions_list[index - 1])
})

nextBtn.addEventListener('click', () => {
  let index = actions_list.findIndex(action => selectedAction?.id == action.id)
  selectAction(actions_list[index + 1])
})

function groupActions(actions: Action[]): ActionGroup[] {
  let groups: ActionGroup[] = []
  for (let i = 0; i < actions.length; i++) {
    let last_group = groups[groups.length - 1]
    let action = actions[i]
    let category = action.category || 'Unclassified Category'
    if (last_group?.category == category) {
      last_group.actions.push(action)
    } else {
      groups.push({ category, actions: [action] })
    }
  }
  return groups
}
async function loadActionList() {
  cardGroupList.textContent = 'Loading...'
  let { completed_actions } = await loadCompletedActions()

  let { actions } = await getActions({})
  actions_list = actions
  cardGroupList.textContent = ''
  let categories = groupActions(actions)
  for (let { category, actions } of categories) {
    let groupItem = cloneElement(cardListGroupItemTemplate)

    let groupTitle = querySelector('.card-group-title', groupItem)
    groupTitle.textContent = `${category || ''} (${actions.length} actions)`
    groupTitle.addEventListener('click', () => {
      cardList.hidden = !cardList.hidden
      addNewActionBtn.hidden = !addNewActionBtn.hidden
      if (cardList.hidden) {
        selectedCategory = null
      } else {
        selectedCategory = category
      }
    })

    let cardList = querySelector('.card-list', groupItem)
    cardList.textContent = ''
    cardList.hidden = selectedCategory != category

    let addNewActionBtn = querySelector('.addNewActionBtn', groupItem)
    addNewActionBtn.hidden = selectedCategory != category
    addNewActionBtn.addEventListener('click', async () => {
      let json = await addNewAction({})
      let node = addActionToList({
        id: json.action_id,
        name: json.name,
        desc: '',
        duration: 10,
        filename: null,
        order: json.order,
        voice_only: false,
        category,
      })
      node.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    })

    function addActionToList(action: GetActionsOutput['actions'][number]) {
      let card = cardTemplate.cloneNode(true) as HTMLDivElement

      let actionTitle = querySelector('.action-title', card) as HTMLElement
      let actionDesc = querySelector('.action-desc', card) as HTMLElement
      let actionDuration = querySelector(
        '.action-duration',
        card,
      ) as HTMLElement
      let actionOrder = querySelector('.action-order', card) as HTMLElement
      let actionVoiceOnly = querySelector(
        '.action-voice_only',
        card,
      ) as HTMLElement

      actionTitle.textContent = action.name
      actionDesc.textContent = action.desc
      actionDuration.textContent = action.duration.toString()
      actionVoiceOnly.textContent = action.voice_only ? 'yes' : 'no'
      actionOrder.textContent = action.order.toString()

      let deleteBtn = querySelector('.deleteBtn', card) as HTMLButtonElement
      let editBtn = querySelector('.editBtn', card) as HTMLButtonElement
      let cancelBtn = querySelector('.cancelBtn', card) as HTMLButtonElement
      let saveBtn = querySelector('.saveBtn', card) as HTMLButtonElement

      let replaceVideoButton = querySelector(
        '.replaceVideoButton',
        card,
      ) as HTMLButtonElement

      deleteBtn.onclick = async () => {
        await deleteAction({ params: { action_id: action.id } })
        card.remove()
      }

      let actionVideo = querySelector('.actionVideo', card) as HTMLVideoElement
      if (action.filename) {
        actionVideo.src = '/uploads/action/' + action.filename
      }

      let videoFile: File | null = null

      replaceVideoButton.onclick = async () => {
        let [file] = await selectVideo({})
        if (!file) return
        let dataUrl = await fileToBase64String(file)
        actionVideo.src = dataUrl
        videoFile = file
      }

      let actionReplay = querySelector('.replayBtn', card) as HTMLButtonElement
      actionReplay.addEventListener('click', () => {
        actionVideo.currentTime = 0
        actionVideo.play()
      })

      // TODO update UI to re-arrange action order relative to other action
      // e.g. before X or after X
      function toEditMode() {
        editBtn.hidden = true
        cancelBtn.hidden = false
        saveBtn.hidden = false
        actionVideo.parentElement!.hidden = false
        replaceVideoButton.hidden = false
        actionReplay.hidden = true
        selectActionButton.hidden = true
      }

      function toViewMode() {
        editBtn.hidden = false
        cancelBtn.hidden = true
        saveBtn.hidden = true
        actionVideo.parentElement!.hidden = !action.filename
        replaceVideoButton.hidden = true
        actionReplay.hidden = !action.filename
        selectActionButton.hidden = false

        actionTitle.textContent = action.name
        actionDesc.textContent = action.desc
        actionDuration.textContent = action.duration.toString()
        actionVoiceOnly.textContent = action.voice_only ? 'yes' : 'no'
        actionOrder.textContent = action.order.toString()
        if (action.filename) {
          actionVideo.src = '/uploads/action/' + action.filename
        }
      }

      // TODO delete this part if no longer needed
      editBtn.addEventListener('click', () => {
        toEditMode()
        //TODO voice only checkbox

        let nameInput = document.createElement('input')
        nameInput.value = action.name
        nameInput.placeholder = 'Action Name'
        actionTitle.textContent = ''
        actionTitle.appendChild(nameInput)

        let descInput = document.createElement('textarea')
        descInput.value = action.desc
        descInput.placeholder = 'Action Description'
        actionDesc.textContent = ''
        actionDesc.appendChild(descInput)

        let durationInput = document.createElement('input')
        durationInput.type = 'number'
        durationInput.step = '1'
        durationInput.value = action.duration.toString()
        durationInput.placeholder = 'Duration (seconds)'
        actionDuration.textContent = ''
        actionDuration.appendChild(durationInput)

        let voiceOnlyInput = document.createElement('input')
        voiceOnlyInput.type = 'checkbox'
        voiceOnlyInput.checked = action.voice_only
        actionVoiceOnly.textContent = ''
        actionVoiceOnly.appendChild(voiceOnlyInput)

        let orderInput = document.createElement('input')
        orderInput.type = 'number'
        orderInput.step = '0.01'
        orderInput.value = action.order.toString()
        orderInput.placeholder = 'Action Order'
        actionOrder.textContent = ''
        actionOrder.appendChild(orderInput)
      })

      saveBtn.addEventListener('click', async () => {
        let nameInput = querySelector(
          '.action-title input',
          card,
        ) as HTMLInputElement
        let descInput = querySelector(
          '.action-desc textarea',
          card,
        ) as HTMLInputElement
        let durationInput = querySelector(
          '.action-duration input',
          card,
        ) as HTMLInputElement
        let voiceOnlyInput = querySelector(
          '.action-voice_only input',
          card,
        ) as HTMLInputElement
        let orderInput = querySelector(
          '.action-order input',
          card,
        ) as HTMLInputElement

        let uploadedFile: UploadedFile | null = null
        if (videoFile) {
          let uploadResult = await uploadFiles('action', [videoFile])
          uploadedFile = uploadResult.files[0]
        }

        await updateAction({
          params: { action_id: action.id },
          body: {
            name: nameInput.value,
            desc: descInput.value,
            duration: durationInput.valueAsNumber,
            voice_only: voiceOnlyInput.checked,
            order: orderInput.valueAsNumber,
            file_id: uploadedFile?.id || null,
          },
        })

        action.name = nameInput.value
        action.desc = descInput.value
        action.duration = durationInput.valueAsNumber
        action.voice_only = voiceOnlyInput.checked
        action.order = orderInput.valueAsNumber
        action.filename = uploadedFile?.filename || action.filename

        toViewMode()
      })

      cancelBtn.onclick = () => {
        toViewMode()
      }

      let actionStatus = querySelector('.action-status', card)

      let selectActionButton = querySelector(
        '.record--select-button',
        card,
      ) as HTMLButtonElement

      selectActionButton.addEventListener('click', () => {
        actionDialog.open = false
        selectAction(action)
      })

      let abortActionButton = querySelector(
        '.record--abort-button',
        card,
      ) as HTMLButtonElement

      abortActionButton.addEventListener('click', async () => {
        let { record_id, abort_time } = await submitActionAbort({
          body: {
            action_id: action.id,
            sampler_code: samplerInput.value,
          },
        })
        recordList
          .querySelectorAll('.record--item')
          .forEach(item => item.classList.remove('final'))
        addRecord({
          record_id,
          filename: null,
          remark: null,
          upload_time: abort_time,
          mark_final_time: abort_time,
        })
      })

      let videoDiv = querySelector('.videoDiv', card)
      let recordList = querySelector('.record--list', card)
      let recordItemTemplate = querySelector('.record--item', recordList)
      recordItemTemplate.remove()

      let records =
        completed_actions.find(item => item.action_id == action.id)?.records ||
        []

      if (records.length > 0) {
        deleteBtn.hidden = true
      }

      function addRecord(
        record: GetCompletedActionIdsOutput['completed_actions'][number]['records'][number],
      ) {
        let recordItem = recordItemTemplate.cloneNode(true) as HTMLElement

        if (record.mark_final_time) {
          recordItem.classList.add('final')
        }
        if (!record.filename) {
          recordItem.classList.add('aborted')
        }
        if (record.mark_final_time && !record.filename) {
          abortActionButton.disabled = true
        }

        querySelector('.record--upload-time', recordItem).textContent =
          new Date(record.upload_time).toLocaleString()

        let recordRemark = querySelector(
          '.record--remark textarea',
          recordItem,
        ) as HTMLTextAreaElement
        recordRemark.value = record.remark || ''
        recordRemark.addEventListener('change', async () => {
          await updateActionSampleRemark({
            params: { record_id: record.record_id },
            body: { remark: recordRemark.value },
          })
          record.remark = recordRemark.value
          showInfoToast('Saved remark')
        })

        let video = querySelector(
          '.record--video',
          recordItem,
        ) as HTMLVideoElement
        video.src = '/uploads/sample/' + record.filename
        video.onplay = () => {
          video.onclick = () => {
            video.pause()
          }
        }
        video.onpause = () => {
          video.onclick = () => {
            video.play()
          }
        }
        if (!record.filename) {
          video.outerHTML = '(Aborted)'
        }

        querySelector('.record--mark-button', recordItem).onclick =
          async () => {
            await markActionSampleFinal({
              params: { record_id: record.record_id },
            })
            recordList
              .querySelectorAll('.record--item.aborted')
              .forEach(item => item.remove())
            recordList
              .querySelectorAll('.record--item')
              .forEach(item => item.classList.remove('final'))
            recordItem.classList.add('final')
            abortActionButton.disabled = false
          }

        recordList.appendChild(recordItem)
      }

      for (let record of records) {
        addRecord(record)
      }

      let exists = records.length > 0
      if (exists) {
        actionStatus.textContent = '(Finished)'
        actionStatus.style.border = '2px solid green'
        actionStatus.style.padding = '2px'
        // videoDiv.remove()
      } else if (samplerInput.value != '') {
        actionStatus.textContent = '(Not Finished)'
        actionStatus.style.border = '2px solid red'
        actionStatus.style.padding = '2px'
        // recordList.remove()
      }

      toViewMode()

      cardList.appendChild(card)

      return card
    }

    for (let action of actions) {
      addActionToList(action)
    }

    cardGroupList.appendChild(groupItem)
  }
  editActionsBtn.onclick = () => {
    if (document.body.dataset.editMode == 'true') {
      document.body.dataset.editMode = 'false'
    } else {
      document.body.dataset.editMode = 'true'
    }
  }
}

async function loadCompletedActions() {
  let sampler = samplerInput.value.trim()
  localStorage.setItem('sampler', sampler)
  if (!sampler) {
    return { completed_actions: [] }
  }
  let { completed_actions } = await getCompletedActionIds({
    query: { sampler_code: samplerInput.value },
  })
  return { completed_actions }
}

selectVideosBtn.addEventListener('click', () => {
  loadActionList()

  actionDialog.open = true
})

let front = true
cameraControlBtn.addEventListener('click', () => {
  let display_text = front ? 'front' : 'back'
  console.log('Camera currently is ' + display_text)
  front = !front
  display_text = front ? 'front' : 'back'
  setButtonText(cameraControlBtn, 'Now: ' + display_text)
  console.log('Camera switch to ' + display_text)

  if (!front) {
    video.classList.add('anti-mirror')
    canvas.classList.add('anti-mirror')
  } else {
    video.classList.remove('anti-mirror')
    canvas.classList.remove('anti-mirror')
  }
})

{
  let scoreAnalysisChecker = querySelector(
    '#scoreAnalysisChecker',
    scoreAnalysisDialog,
  ) as HTMLSelectElement
  scoreAnalysisChecker.onchange = showActionList

  let actionList = querySelector('.action-list', scoreAnalysisDialog)
  let actionRowTemplate = querySelector('.action-row', actionList)
  actionRowTemplate.remove()

  let actionViewer = querySelector('.action-viewer', scoreAnalysisDialog)
  actionViewer.hidden = true

  let scoreSlider = querySelector(
    '.score-slider',
    actionViewer,
  ) as HTMLInputElement
  let scoreImageOpacitySlider = querySelector(
    '.score-image--opacity-slider',
    actionViewer,
  ) as HTMLInputElement
  let scoreMin = querySelector('.score-min', actionViewer)
  let scoreMax = querySelector('.score-max', actionViewer)
  let scoreCurrent = querySelector('.score-current', actionViewer)
  let scoreSampler = querySelector('.score-sampler', actionViewer)
  let scoreFrames = querySelector('.score-frames', actionViewer)
  let scoreFPS = querySelector('.score-fps', actionViewer)
  let scoreResolution = querySelector('.score-resolution', actionViewer)
  let scoreImageContainer = querySelector('.score-image--container')
  let scoreImage = querySelector('img', scoreImageContainer) as HTMLImageElement
  let scoreVideoLink = querySelector(
    '.score-video-link',
    actionViewer,
  ) as HTMLAnchorElement

  /* action score accuracy stats */
  let scoreStatsWrong = querySelector(
    '[data-score-stats="wrong"]',
    actionViewer,
  ) as HTMLSpanElement
  let scoreStatsInaccurate = querySelector(
    '[data-score-stats="inaccurate"]',
    actionViewer,
  ) as HTMLSpanElement
  let scoreStatsPartiallyAccurate = querySelector(
    '[data-score-stats="partially-accurate"]',
    actionViewer,
  ) as HTMLSpanElement
  let scoreStatsAccurate = querySelector(
    '[data-score-stats="accurate"]',
    actionViewer,
  ) as HTMLSpanElement
  let scoreStatsUnrated = querySelector(
    '[data-score-stats="unrated"]',
    actionViewer,
  ) as HTMLSpanElement

  /* face landmark accuracy stats  */
  let landmarkStatsWrong = querySelector(
    '[data-landmark-stats="wrong"]',
    actionViewer,
  ) as HTMLSpanElement
  let landmarkStatsInaccurate = querySelector(
    '[data-landmark-stats="inaccurate"]',
    actionViewer,
  ) as HTMLSpanElement
  let landmarkStatsPartiallyAccurate = querySelector(
    '[data-landmark-stats="partially-accurate"]',
    actionViewer,
  ) as HTMLSpanElement
  let landmarkStatsAccurate = querySelector(
    '[data-landmark-stats="accurate"]',
    actionViewer,
  ) as HTMLSpanElement
  let landmarkStatsUnrated = querySelector(
    '[data-landmark-stats="unrated"]',
    actionViewer,
  ) as HTMLSpanElement

  let plotAllBtn = querySelector('.plotAllBtn', actionViewer)
  let scorePlotContainer = querySelector('#scorePlotContainer', scorePlotDialog)

  let drawingContext = createFaceLandmarksCanvas()
  let { canvas, context, drawingUtils } = drawingContext
  canvas.onclick = () => {
    canvas.toBlob(blob => {
      if (!blob) return
      let url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      URL.revokeObjectURL(url)
    }, 'image/jpeg')
  }
  scoreImageContainer.appendChild(canvas)

  scoreImageOpacitySlider.value = '100'

  scoreAnalysisBtn.onclick = () => {
    scoreAnalysisDialog.open = !scoreAnalysisDialog.open
    if (!scoreAnalysisDialog.open) return

    showActionList()
  }

  async function showActionList() {
    let { actions } = await getActionsWithScore({
      query: { checker: scoreAnalysisChecker.value },
    })
    actionList.textContent = ''
    for (let action of actions) {
      if (is_dev_formula && action.version !== dev_formula_version) {
        continue
      }
      let formula = lookupActionFormula({
        action_name: action.name,
        version: action.version,
      })
      if (!formula.in_review) {
        continue
      }
      let row = actionRowTemplate.cloneNode(true) as HTMLElement
      querySelector('.action-name', row).textContent =
        `${action.id}: ${action.name}`
      querySelector('.action-version', row).textContent = action.version
      querySelector('.action-count', row).textContent =
        `${action.has_score} ${action.no_score ? `(${action.no_score})` : ''} | ${action.pending}`
      querySelector('.action-check--score', row).textContent =
        `${action.action_score_checked} | ${action.action_score_unchecked}`
      querySelector('.action-check--landmark', row).textContent =
        `${action.face_landmark_checked} | ${action.face_landmark_unchecked}`
      querySelector('.action-max', row).textContent = action.max.toFixed(3)
      querySelector('.action-min', row).textContent = action.min.toFixed(3)
      let viewBtn = querySelector('.viewBtn', row) as HTMLButtonElement
      let plotBtn = querySelector('.plotBtn', row) as HTMLButtonElement

      function highlightRow(action: (typeof actions)[number]) {
        for (let i = 0; i < actionList.children.length; i++) {
          let row = actionList.children[i] as HTMLElement
          let is_matched =
            querySelector('.action-name', row).innerText ==
              `${action.id}: ${action.name}` &&
            querySelector('.action-version', row).innerText == action.version
          row.style.fontWeight = is_matched ? 'bold' : 'normal'
        }
      }

      async function viewAction(
        action: GetActionsWithScoreOutput['actions'][number],
        options: { index: number | null },
      ) {
        let formula = lookupActionFormula({
          action_name: action.name,
          version: action.version,
        }) as ActionFormula

        plotAllBtn.onclick = () => {
          plotAction(action, { index: scoreSlider.valueAsNumber })
        }

        highlightRow(action)
        actionViewer.hidden = true
        let { snapshots } = await getActionSnapshots({
          params: { action_id: action.id },
          query: {
            version: action.version,
            checker: scoreAnalysisChecker.value,
          },
        })
        actionViewer.hidden = false
        scoreMin.textContent = snapshots[0].score.toFixed(3)
        scoreMax.textContent = snapshots[snapshots.length - 1].score.toFixed(3)
        scoreSlider.min = '0'
        scoreSlider.max = (snapshots.length - 1).toString()
        scoreSlider.value = options.index?.toString() || scoreSlider.max

        showActionCheckStats()
        function showActionCheckStats() {
          let wrong = 0

          let score_inaccurate = 0
          let score_partially_accurate = 0
          let score_accurate = 0
          let score_unrated = 0

          let landmark_inaccurate = 0
          let landmark_partially_accurate = 0
          let landmark_accurate = 0
          let landmark_unrated = 0

          for (let snapshot of snapshots) {
            if (snapshot.wrong_video_time) {
              wrong++
              continue
            }
            if (!snapshot.wrong_video_time) {
              switch (snapshot.action_score_accuracy) {
                case 0:
                  score_inaccurate++
                  break
                case 0.5:
                  score_partially_accurate++
                  break
                case 1:
                  score_accurate++
                  break
                case null:
                  score_unrated++
                  break
              }
            }
            switch (snapshot.face_landmark_accuracy) {
              case 0:
                landmark_inaccurate++
                break
              case 0.5:
                landmark_partially_accurate++
                break
              case 1:
                landmark_accurate++
                break
              case null:
                landmark_unrated++
                break
            }
          }

          scoreStatsWrong.textContent = wrong.toString()
          scoreStatsInaccurate.textContent = score_inaccurate.toString()
          scoreStatsPartiallyAccurate.textContent =
            score_partially_accurate.toString()
          scoreStatsAccurate.textContent = score_accurate.toString()
          scoreStatsUnrated.textContent = score_unrated.toString()

          landmarkStatsWrong.textContent = wrong.toString()
          landmarkStatsInaccurate.textContent = landmark_inaccurate.toString()
          landmarkStatsPartiallyAccurate.textContent =
            landmark_partially_accurate.toString()
          landmarkStatsAccurate.textContent = landmark_accurate.toString()
          landmarkStatsUnrated.textContent = landmark_unrated.toString()

          action.action_score_checked =
            wrong + score_inaccurate + score_partially_accurate + score_accurate
          action.action_score_unchecked = score_unrated

          action.face_landmark_checked =
            landmark_inaccurate +
            landmark_partially_accurate +
            landmark_accurate
          action.face_landmark_unchecked = landmark_unrated

          querySelector('.action-check--score', row).textContent =
            `${action.action_score_checked} | ${action.action_score_unchecked}`
          querySelector('.action-check--landmark', row).textContent =
            `${action.face_landmark_checked} | ${action.face_landmark_unchecked}`
        }

        showImage()
        scoreSlider.oninput = showImage
        function showImage() {
          let index = scoreSlider.valueAsNumber
          let snapshot = snapshots[index]
          scoreCurrent.textContent = snapshot.score.toFixed(3)
          scoreSampler.textContent = snapshot.sampler_code
          scoreFrames.textContent = snapshot.frames.toString()
          scoreFPS.textContent = snapshot.fps.toFixed(2)
          scoreResolution.textContent = snapshot.resolution

          function showScoreCheckState() {
            let nodes =
              actionViewer.querySelectorAll<HTMLElement>('[data-check-state]')

            for (let node of nodes) {
              node.classList.remove('selected')
            }

            if (snapshot.wrong_video_time) {
              nodes[0].classList.add('selected')
              return
            }

            switch (snapshot.action_score_accuracy) {
              case 0:
                nodes[1].classList.add('selected')
                break
              case 0.5:
                nodes[2].classList.add('selected')
                break
              case 1:
                nodes[3].classList.add('selected')
                break
            }

            switch (snapshot.face_landmark_accuracy) {
              case 0:
                nodes[4].classList.add('selected')
                break
              case 0.5:
                nodes[5].classList.add('selected')
                break
              case 1:
                nodes[6].classList.add('selected')
                break
            }
          }

          showScoreCheckState()
          onAccuracyKeyPressed = async key => {
            if (key == '0') {
              snapshot.wrong_video_time = Date.now()
              snapshot.action_score_accuracy = null
              snapshot.face_landmark_accuracy = null
              await markActionSampleVideoWrong({
                params: {
                  action_sample_score_id: snapshot.action_sample_score_id,
                },
              })
            }
            if ('1' <= key && key <= '3') {
              snapshot.wrong_video_time = null
              switch (key) {
                case '1':
                  snapshot.action_score_accuracy = 0
                  break
                case '2':
                  snapshot.action_score_accuracy = 0.5
                  break
                case '3':
                  snapshot.action_score_accuracy = 1
                  break
              }
              await updateSampleActionScoreAccuracy({
                query: { checker: scoreAnalysisChecker.value },
                params: {
                  action_sample_score_id: snapshot.action_sample_score_id,
                },
                body: { accuracy: snapshot.action_score_accuracy! },
              })
            }
            if ('4' <= key && key <= '6') {
              snapshot.wrong_video_time = null
              switch (key) {
                case '4':
                  snapshot.face_landmark_accuracy = 0
                  break
                case '5':
                  snapshot.face_landmark_accuracy = 0.5
                  break
                case '6':
                  snapshot.face_landmark_accuracy = 1
              }
              await updateSampleFaceLandmarkAccuracy({
                query: { checker: scoreAnalysisChecker.value },
                params: {
                  action_sample_score_id: snapshot.action_sample_score_id,
                },
                body: { accuracy: snapshot.face_landmark_accuracy! },
              })
            }
            showScoreCheckState()
            showActionCheckStats()
          }

          scoreImage.style.opacity = '0.5'
          canvas.hidden = true
          let src = '/uploads/sample/' + snapshot.filename
          scoreImage.onload = async () => {
            if (!scoreImage.src.endsWith(src)) return

            scoreImage.style.opacity = '1'
            scoreResolution.textContent = `${scoreImage.naturalWidth}x${scoreImage.naturalHeight}`

            let faceLandmarker = await getFaceLandmarker({
              runningMode: 'IMAGE',
            })
            let tongueLandmarker = formula.is_tongue
              ? await getTongueLandmarker()
              : null
            let jawLandmarker = formula.is_jaw ? await getJawLandmarker() : null

            canvas.hidden = false
            canvas.width = scoreImage.naturalWidth
            canvas.height = scoreImage.naturalHeight
            context.clearRect(0, 0, canvas.width, canvas.height)

            let rect = scoreImage.getBoundingClientRect()
            //canvas.style.left = `${rect.left}px`
            //canvas.style.top = `${rect.top}px`
            canvas.style.width = `${rect.width}px`
            canvas.style.height = `${rect.height}px`

            let faceLandmarkerResult = faceLandmarker.detect(scoreImage)
            let tongueLandmarkerResult: TongueLandmarkerResult =
              tongueLandmarker
                ? await detectTongueLandmarks(
                    tongueLandmarker,
                    faceLandmarkerResult,
                    scoreImage,
                    canvas,
                    { skip_threshold: true },
                  )
                : {}
            let jawLandmarkerResult: JawLandmarkerResult = jawLandmarker
              ? await detectJawLandmarks(
                  jawLandmarker,
                  faceLandmarkerResult,
                  scoreImage,
                  canvas,
                  { skip_threshold: true },
                )
              : {}

            let actionContext: ActionContext = {
              faceLandmarks: faceLandmarkerResult.faceLandmarks[0],
              faceBlendshapes: faceLandmarkerResult.faceBlendshapes[0],
              tongueLandmark: tongueLandmarkerResult,
              jawLandmark: jawLandmarkerResult,
            }
            actionContext = actionContextToPixelUnit({
              context: actionContext,
              canvas,
            })

            context.drawImage(scoreImage, 0, 0, canvas.width, canvas.height)

            let opacity = scoreImageOpacitySlider.valueAsNumber / 100

            if (tongueLandmarker) {
              drawMediapipeMouthLandmarks(faceLandmarkerResult, drawingUtils, {
                opacity: opacity * 0.6,
              })
              drawTongueLandmarks(tongueLandmarkerResult, drawingContext, {
                opacity,
              })
            }

            if (jawLandmarker) {
              drawMediapipeJawLandmarks(faceLandmarkerResult, drawingUtils, {
                opacity: opacity * 0.6,
              })
              drawJawLandmarks(jawLandmarkerResult, drawingContext, {
                opacity,
              })
            }

            if (!tongueLandmarker && !jawLandmarker) {
              drawFaceLandmarks(faceLandmarkerResult, drawingUtils, {
                opacity,
              })
            }

            drawActionFormula(formula, actionContext, canvas, drawingUtils, {
              opacity,
            })
          }
          scoreImage.src = src
          scoreImageOpacitySlider.oninput = scoreImage.onload

          let videoLink = toVideoLink(snapshot.filename)
          scoreVideoLink.textContent = videoLink.filename
          scoreVideoLink.href = videoLink.href
        }

        if (options.index != null) {
          scoreImage.scrollIntoView({
            behavior: 'instant',
            block: 'center',
          })
        }

        return { snapshots }
      }
      function toVideoLink(filename: string) {
        let prefix = is_local ? '/videos/' : '/uploads/sample/'
        // e.g. xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.mp4-v2-max.jpg
        let parts = filename.split('.')
        filename = parts[0] + '.' + parts[1].split('-')[0]
        return { filename, href: prefix + filename }
      }
      async function plotAction(
        action: GetActionsWithScoreOutput['actions'][number],
        options: { index: number | null },
      ) {
        let { snapshots } = await viewAction(action, options)
        // TODO WIP
        scorePlotDialog.open = true

        scorePlotContainer.textContent = ''
        let rect = scorePlotContainer.getBoundingClientRect()

        let image_width = 120
        let image_height = 120

        let border_width = 8

        let min_y = image_height / 2
        let max_y = rect.height - image_height / 2

        let min_x = image_width / 2

        let range_y = max_y - min_y

        let score_min = snapshots[0].score
        let score_max = snapshots[0].score
        for (let snapshot of snapshots) {
          if (snapshot.score < score_min) {
            score_min = snapshot.score
          }
          if (snapshot.score > score_max) {
            score_max = snapshot.score
          }
        }
        let score_range = score_max - score_min

        let samples = snapshots
          .map((snapshot, index) => {
            let image = new Image()
            return { snapshot, index, score: snapshot.score, image }
          })
          .sort((a, b) => a.score - b.score)

        let x = min_x

        for (let { snapshot, index, image } of samples) {
          let score_relative = (snapshot.score - score_min) / score_range
          let y = min_y + score_relative * range_y

          image.src = '/uploads/sample/' + snapshot.filename

          image.style.left = `${x}px`
          image.style.top = `${y}px`

          let border = `${border_width}px solid `

          if (snapshot.wrong_video_time) {
            image.style.border = border + 'blue'
            image.title = 'wrong video'
          }
          switch (snapshot.action_score_accuracy) {
            case 0:
              image.style.border = border + 'red'
              image.title = 'inaccurate'
              break
            case 0.5:
              image.style.border = border + 'darkorange'
              image.title = 'partially accurate'
              break
            case 1:
              image.style.border = border + 'green'
              image.title = 'accurate'
              break
          }

          image.onclick = () => {
            scorePlotDialog.open = false
            scoreSlider.value = index.toString()
            scoreSlider.oninput!(null as any)
            scoreSlider.focus()
          }

          scorePlotContainer.appendChild(image)

          x += image_width
        }

        let index = scoreSlider.valueAsNumber
        let sample = samples.find(sample => sample.index == index)
        if (sample) {
          sample.image.scrollIntoView({
            behavior: 'instant',
            inline: 'center',
          })
          sample.image.style.outline = `${border_width}px solid cyan`
          sample.image.style.width = image_width - border_width * 2 + 'px'
          sample.image.style.height = image_height - border_width * 2 + 'px'
          sample.image.style.zIndex = '1'
        }
      }
      viewBtn.onclick = async () => {
        await viewAction(action, { index: null })
      }
      plotBtn.onclick = async () => {
        await plotAction(action, { index: null })
      }
      actionList.appendChild(row)
    }
  }

  let onAccuracyKeyPressed = (
    key: '0' | '1' | '2' | '3' | '4' | '5' | '6',
  ) => {}

  window.addEventListener('keypress', event => {
    if (document.activeElement != scoreSlider) return
    switch (event.key) {
      case '0':
      case '1':
      case '2':
      case '3':
      case '4':
      case '5':
      case '6':
        onAccuracyKeyPressed(event.key)
    }
  })
}

{
  let refreshButton = querySelector(
    '.check-ddk--refresh-btn',
  ) as HTMLButtonElement

  let chartText_detected = querySelector('#checkDDKChartText-detected')
  let chartText_marked = querySelector('#checkDDKChartText-marked')
  let chartText_accurate = querySelector('#checkDDKChartText-accurate')

  let timeDomainCanvas = querySelector(
    '#checkDDKTimeDomainCanvas',
  ) as HTMLCanvasElement
  let timeDomainContext = timeDomainCanvas.getContext('2d')!

  let deltaCanvas = querySelector('#checkDDKDeltaCanvas') as HTMLCanvasElement
  let deltaContext = deltaCanvas.getContext('2d')!

  let spectrogramCanvas = querySelector(
    '#checkDDKSpectrogramCanvas',
  ) as HTMLCanvasElement
  let spectrogramContext = spectrogramCanvas.getContext('2d')!

  timeDomainCanvas.onclick = seekProgress
  deltaCanvas.onclick = markSegment
  deltaCanvas.oncontextmenu = deleteSegment
  spectrogramCanvas.onclick = markActionStartTime

  let selectedSample: GetDDKSampleListOutput['samples'][number] | null = null
  let ddkAnalysisResult: ReturnType<typeof analysisDDKByTimeDomain> | null =
    null

  function seekProgress(event: MouseEvent) {
    let rect = timeDomainCanvas.getBoundingClientRect()
    let progress = (event.clientX - rect.left) / rect.width
    audio.currentTime = progress * audio.duration
    if (audio.paused) {
      audio.play()
    } else {
      audio.pause()
    }
    startTimer()
  }

  type MarkSegment = {
    start_time: number
    end_time: number
    status: 'accurate' | 'inaccurate' | null
  }

  let markStartTime: number | null = null

  function markSegment(event: MouseEvent) {
    if (!selectedSample) return
    let { time, segment } = lookupSegment(event, selectedSample)
    if (!segment) {
      if (markStartTime == null) {
        markStartTime = time
        return
      } else {
        if (time > markStartTime) {
          segment = {
            start_time: markStartTime,
            end_time: time,
            status: null,
          }
        } else {
          segment = {
            start_time: time,
            end_time: markStartTime,
            status: null,
          }
        }
        markStartTime = null
        selectedSample.segments.push(segment)
      }
    } else {
      switch (segment.status) {
        case 'accurate':
          segment.status = 'inaccurate'
          break
        case null:
        case 'inaccurate':
          segment.status = 'accurate'
          break
      }
    }
    drawProgress()
    updateSegmentText()
    playSegment(segment)
  }

  async function playSegment(segment: MarkSegment) {
    audio.currentTime = segment.start_time
    audio.playbackRate = audioSpeedSlider.valueAsNumber
    audio.play()
    // cancelAnimationFrame(timer)
    // drawProgress()
    let interval =
      ((segment.end_time - segment.start_time) /
        audioSpeedSlider.valueAsNumber) *
      1000
    console.log({ interval })
    setTimeout(() => {
      audio.pause()
      // cancelAnimationFrame(timer)
    }, interval)
  }

  function deleteSegment(event: MouseEvent) {
    if (!selectedSample) return
    let { segment } = lookupSegment(event, selectedSample)
    if (!segment) return
    let index = selectedSample.segments.indexOf(segment)
    selectedSample.segments.splice(index, 1)
    drawProgress()
    updateSegmentText()
    event.preventDefault()
  }

  function updateSegmentText() {
    if (!selectedSample) {
      chartText_detected.textContent =
        ddkAnalysisResult?.combinedSegments.length.toString() ?? '-'
      chartText_marked.textContent = '-'
      return
    }

    // show auto detected segments
    let start_time = selectedSample.action_start_time
    let end_time = selectedSample.action_end_time
    if (start_time && !end_time) {
      end_time = start_time + actionTimeDuration
    }
    if (!start_time) {
      start_time = 0
      end_time = audio.duration
    }
    if (!ddkAnalysisResult) {
      chartText_detected.textContent = '-'
    } else {
      let n = 0
      for (let segment of ddkAnalysisResult.combinedSegments) {
        let total =
          ddkAnalysisResult.segments[ddkAnalysisResult.segments.length - 1].end
        let start = (segment.start / total) * audio.duration
        let end = (segment.end / total) * audio.duration
        if ((start >= start_time! && end <= end_time!) || !start_time) {
          n++
        }
      }
      chartText_detected.textContent = `${n}`
    }

    // show manually marked segments
    {
      let n = selectedSample.segments.length
      let i = selectedSample.segments.filter(
        segment => segment.status != null,
      ).length
      chartText_marked.textContent = `${i}/${n}`
    }

    chartText_accurate.textContent = selectedSample.segments
      .filter(segment => segment.status == 'accurate')
      .length.toString()
  }

  function lookupSegment(
    event: MouseEvent,
    sample: GetDDKSampleListOutput['samples'][number],
  ) {
    let rect = timeDomainCanvas.getBoundingClientRect()
    let progress = (event.clientX - rect.left) / rect.width
    let time = progress * audio.duration
    let segment = sample.segments.find(
      segment => segment.start_time <= time && segment.end_time >= time,
    )
    return { time, segment }
  }

  function draw_segment() {
    if (!selectedSample) return
    deltaContext.putImageData(deltaImageData, 0, 0)
    let progress = audio.currentTime / audio.duration
    drawProgressOnCanvas(deltaCanvas, deltaContext, progress)
    for (let segment of selectedSample.segments) {
      let left = (segment.start_time / audio.duration) * deltaCanvas.width
      let right = (segment.end_time / audio.duration) * deltaCanvas.width
      let width = right - left
      let top = 0
      let height = deltaCanvas.height
      deltaContext.fillStyle =
        segment.status == 'accurate'
          ? '#00ff0055'
          : segment.status == 'inaccurate'
            ? '#ff000055'
            : '#ffff0055'
      deltaContext.fillRect(left, top, width, height)
    }
  }

  let actionTimeDuration = 10

  function markActionStartTime(event: MouseEvent) {
    if (!selectedSample) return
    let rect = spectrogramCanvas.getBoundingClientRect()
    let progress = (event.clientX - rect.left) / rect.width
    let time = progress * audio.duration
    if (selectedSample.action_start_time == null) {
      selectedSample.action_start_time = time
    } else if (
      selectedSample.action_end_time == null &&
      time > selectedSample.action_start_time
    ) {
      selectedSample.action_end_time = time
    } else {
      selectedSample.action_start_time = time
      selectedSample.action_end_time = null
    }
    drawProgress()
  }

  function drawActionStartTime() {
    if (!selectedSample) return
    if (selectedSample.action_start_time == null) return

    let start = 0
    let end = selectedSample.action_start_time / audio.duration
    drawDimRegion(timeDomainCanvas, timeDomainContext, start, end)
    drawDimRegion(deltaCanvas, deltaContext, start, end)
    drawDimRegion(spectrogramCanvas, spectrogramContext, start, end)

    start =
      (selectedSample.action_end_time ??
        selectedSample.action_start_time + actionTimeDuration) / audio.duration
    end = 1
    drawDimRegion(timeDomainCanvas, timeDomainContext, start, end)
    drawDimRegion(deltaCanvas, deltaContext, start, end)
    drawDimRegion(spectrogramCanvas, spectrogramContext, start, end)
  }

  function drawDimRegion(
    canvas: HTMLCanvasElement,
    context: CanvasRenderingContext2D,
    start: number,
    end: number,
  ) {
    let left = start * canvas.width
    let right = end * canvas.width
    let width = right - left
    let top = 0
    let height = canvas.height
    context.fillStyle = '#00000055'
    context.fillRect(left, top, width, height)
  }

  let chartContainer = timeDomainCanvas.parentElement!

  let checker = querySelector('.check-ddk--checker') as HTMLInputElement

  let container = querySelector('.check-ddk--container') as HTMLElement

  let chartWidthSlider = querySelector(
    '.check-ddk--chart-width-slider',
  ) as HTMLInputElement
  let chartWidthValue = querySelector(
    '.check-ddk--chart-width-value',
  ) as HTMLSpanElement
  chartWidthSlider.value = '100'
  // chartWidthSlider.value = '4600' // for debugging by comparing w/wo merging segments
  updateChartWidth()

  function updateChartWidth() {
    let value = `${chartWidthSlider.value}%`
    chartWidthValue.textContent = value
    container.style.setProperty('--chart-width', value)
  }

  let updateTimeDomainTimer = setTimeout(() => {})
  chartWidthSlider.oninput = () => {
    updateChartWidth()
    clearTimeout(updateTimeDomainTimer)
    updateTimeDomainTimer = setTimeout(() => {
      initTimeDomainImageData()
      drawProgress()
    }, 500)
    drawProgress()
  }

  let timer = requestAnimationFrame(() => {})

  function startTimer() {
    cancelAnimationFrame(timer)
    timer = requestAnimationFrame(drawProgress)
  }

  function drawProgress() {
    draw_time_domain()
    draw_segment()
    draw_spectrogram()
    let progress = audio.currentTime / audio.duration
    drawProgressOnCanvas(timeDomainCanvas, timeDomainContext, progress)
    drawProgressOnCanvas(deltaCanvas, deltaContext, progress)
    drawProgressOnCanvas(spectrogramCanvas, spectrogramContext, progress)
    drawActionStartTime()
    updateSegmentText()
    let rect = chartContainer.getBoundingClientRect()
    let scrollLeft = chartContainer.scrollWidth * progress - rect.width / 2
    if (scrollLeft < 0) {
      scrollLeft = 0
    }
    chartContainer.scrollLeft = scrollLeft
    if (audio.paused) {
      return
    }
    timer = requestAnimationFrame(drawProgress)
  }

  function drawProgressOnCanvas(
    canvas: HTMLCanvasElement,
    context: CanvasRenderingContext2D,
    progress: number,
  ) {
    let left = progress * canvas.width
    let top = 0
    let width = 1
    let height = canvas.height
    context.fillStyle = 'red'
    context.fillRect(left, top, width, height)
  }

  let draw_spectrogram = () => {
    // placeholder, to be replaced by spectrogram.draw()
  }

  function draw_time_domain() {
    timeDomainContext.putImageData(timeDomainImageData, 0, 0)
    deltaContext.putImageData(deltaImageData, 0, 0)
  }

  // placeholder, to be replaced when the audioData is available
  let audioData: Float32Array = new Float32Array()
  let timeDomainImageData = timeDomainContext.getImageData(
    0,
    0,
    timeDomainCanvas.width,
    timeDomainCanvas.height,
  )
  let deltaImageData = deltaContext.getImageData(
    0,
    0,
    deltaCanvas.width,
    deltaCanvas.height,
  )
  function initTimeDomainImageData() {
    let frameDuration = 1 / sampleRate
    let windowSize = 0.002 / frameDuration // 32
    let hopSize = windowSize / 4 // 8
    let minFrames = 0.075 / frameDuration // 1200
    ddkAnalysisResult = analysisDDKByTimeDomain({
      audioData,
      windowSize,
      hopSize,
      minFrames,
    })
    let {
      preprocessedAudioData,
      derivative,
      maxValue,
      averageValue,
      averageDerivative,
      maxDerivative,
      upperThresholdValue,
      lowerThresholdValue,
      segments,
      combinedSegments,
    } = ddkAnalysisResult
    let n = preprocessedAudioData.length

    let rect = timeDomainCanvas.getBoundingClientRect()
    timeDomainCanvas.width = Math.min(n, rect.width)
    timeDomainCanvas.height = Math.max(maxValue, rect.height)
    timeDomainContext.clearRect(
      0,
      0,
      timeDomainCanvas.width,
      timeDomainCanvas.height,
    )
    deltaCanvas.width = timeDomainCanvas.width
    deltaCanvas.height = timeDomainCanvas.height
    deltaContext.clearRect(0, 0, deltaCanvas.width, deltaCanvas.height)

    // draw sliding window
    for (let segment of segments) {
      let left = (segment.start / n) * timeDomainCanvas.width
      let right = (segment.end / n) * timeDomainCanvas.width
      let width = right - left
      let value = segment.maxValue / maxValue
      let top = Math.floor((1 - value) * timeDomainCanvas.height)
      if (top < 0) top = 0
      let height = 1
      timeDomainContext.fillStyle = '#0000ff'
      timeDomainContext.fillRect(left, top, width, height)
    }
    for (let i = 0; i < combinedSegments.length; i++) {
      let segment = combinedSegments[i]
      let left = (segment.start / n) * timeDomainCanvas.width
      let right = (segment.end / n) * timeDomainCanvas.width
      let width = right - left
      let top = 0
      let height = timeDomainCanvas.height
      timeDomainContext.fillStyle = i % 2 == 0 ? '#55ff0022' : '#00ff5522'
      timeDomainContext.fillRect(left, top, width, height)

      {
        let total = 0
        let max = 0
        for (let i = segment.start; i < segment.end; i++) {
          let value = preprocessedAudioData[i]
          total += value
          if (value > max) {
            max = value
          }
        }
        let average = total / (segment.end - segment.start)
        top = Math.floor((1 - average) * timeDomainCanvas.height)
        height = timeDomainCanvas.height * 0.1
        top -= height / 2
        timeDomainContext.fillStyle = '#ff00ff55'
        timeDomainContext.fillRect(left, top, width, height)

        top = Math.floor((1 - max) * timeDomainCanvas.height)
        top -= height / 2
        timeDomainContext.fillStyle = '#ff000055'
        timeDomainContext.fillRect(left, top, width, height)
      }
    }

    let drawMode = 'absolute'
    drawMode = 'delta'

    // draw time domain (absolute amplitude)
    for (let i = 0; i < n; i++) {
      let left = (i / n) * timeDomainCanvas.width
      let width = 1
      let value = preprocessedAudioData[i]
      let height = Math.floor(value * timeDomainCanvas.height)
      let top = timeDomainCanvas.height - height
      timeDomainContext.fillStyle = 'red'
      timeDomainContext.fillRect(left, top, width, height)
    }

    // draw delta change
    for (let segment of segments) {
      let left = (segment.start / n) * timeDomainCanvas.width
      let right = (segment.end / n) * timeDomainCanvas.width
      let width = left - right
      let value = segment.maxDerivative / maxDerivative
      let height = Math.floor(Math.abs(value) * timeDomainCanvas.height)
      let top = timeDomainCanvas.height - height
      deltaContext.fillStyle = value > 0 ? 'red' : 'green'
      deltaContext.fillRect(left, top, width, height)
    }

    // draw DDK lines
    drawHorizontalLine(
      timeDomainCanvas,
      timeDomainContext,
      upperThresholdValue,
      '#0000ffaa',
    )
    drawHorizontalLine(
      timeDomainCanvas,
      timeDomainContext,
      averageValue,
      '#ff0000aa',
    )
    drawHorizontalLine(
      timeDomainCanvas,
      timeDomainContext,
      lowerThresholdValue,
      '#ff00ffaa',
    )

    // draw delta lines
    drawHorizontalLine(
      deltaCanvas,
      deltaContext,
      averageDerivative * 2,
      '#0000ffaa',
    )
    drawHorizontalLine(
      deltaCanvas,
      deltaContext,
      averageDerivative,
      '#ff0000aa',
    )
    drawHorizontalLine(
      deltaCanvas,
      deltaContext,
      averageDerivative / 2,
      '#ff00ffaa',
    )

    function drawHorizontalLine(
      canvas: HTMLCanvasElement,
      context: CanvasRenderingContext2D,
      value: number,
      color: string,
    ) {
      let left = 0
      let width = canvas.width
      let top = Math.floor((1 - value / maxValue) * canvas.height)
      let height = 1
      context.fillStyle = color
      context.fillRect(left, top, width, height)
    }

    timeDomainImageData = timeDomainContext.getImageData(
      0,
      0,
      timeDomainCanvas.width,
      timeDomainCanvas.height,
    )
    deltaImageData = deltaContext.getImageData(
      0,
      0,
      deltaCanvas.width,
      deltaCanvas.height,
    )
  }

  let audioSpeedSlider = querySelector(
    '.check-ddk--audio-speed-slider',
  ) as HTMLInputElement
  let audioSpeedValue = querySelector(
    '.check-ddk--audio-speed-value',
  ) as HTMLSpanElement
  audioSpeedSlider.value = '1.00'
  audioSpeedValue.textContent = '1.00'
  audioSpeedSlider.oninput = () => {
    let value = audioSpeedSlider.valueAsNumber
    audioSpeedValue.textContent = value.toFixed(2)
    audio.playbackRate = value
  }

  let healthyFilter = querySelector(
    '.check-ddk--healthy-filter',
  ) as HTMLSelectElement
  let completionFilter = querySelector(
    '.check-ddk--completion-filter',
  ) as HTMLSelectElement
  let doubleCheckFilter = querySelector(
    '.check-ddk--double-check-filter',
  ) as HTMLSelectElement

  let profile = getAudioProfile('low-precision')
  let { sampleRate, windowSize, hopSize, maxFrequency } = profile

  let audio = querySelector('#checkDDKAudio') as HTMLAudioElement

  audio.onplay = () => {
    startTimer()
  }

  audio.onpause = () => {
    cancelAnimationFrame(timer)
  }

  let abortController = new AbortController()

  function applyFilter() {
    for (let actionItem of checkDDKTableBody.children) {
      if (!(actionItem instanceof HTMLElement)) continue
      actionItem.hidden = !filterActionItem(actionItem)
    }
  }

  function filterActionItem(actionItem: HTMLElement) {
    let healthy = actionItem
      .querySelector<HTMLElement>('.check-ddk--sampler')!
      .innerText!.split('\n')
      .pop()
    if (healthyFilter.value != 'all' && healthyFilter.value != healthy) {
      return false
    }

    let totalTimes = actionItem.querySelector<HTMLInputElement>(
      '.check-ddk--total-times',
    )!.value
    let correctTimes = actionItem.querySelector<HTMLInputElement>(
      '.check-ddk--correct-times',
    )!.value
    let completion = totalTimes && correctTimes ? 'filled' : 'not_filled'
    if (
      completionFilter.value != 'all' &&
      completionFilter.value != completion
    ) {
      return false
    }

    let doubleCheck = actionItem.classList.contains('double-checked')
      ? 'double_checked'
      : actionItem.classList.contains('not-double-checked')
        ? 'not_double_checked'
        : '?'
    if (
      doubleCheckFilter.value != 'all' &&
      doubleCheckFilter.value != doubleCheck
    ) {
      return false
    }

    return true
  }

  healthyFilter.onchange = applyFilter
  completionFilter.onchange = applyFilter
  doubleCheckFilter.onchange = applyFilter

  async function loadActionList() {
    let { actions } = await getDDKActionList({})

    checkDDKActionList.textContent = ''
    for (let action of actions) {
      let actionItem = checkDDKActionItemTemplate.cloneNode(
        true,
      ) as HTMLButtonElement
      actionItem.dataset.status =
        action.done >= action.total ? 'complete' : 'incomplete'
      setButtonText(
        actionItem,
        `${action.name} (${action.done}/${action.total})`,
      )
      actionItem.onclick = async () => {
        let { samples } = await getDDKSampleList({
          query: { action_id: action.id },
        })
        checkDDKTableBody.textContent = ''
        for (let sample of samples) {
          let row = checkDDKTableRowTemplate.cloneNode(true) as HTMLElement
          let sampler = querySelector('.check-ddk--sampler', row)
          let totalTimes = querySelector(
            '.check-ddk--total-times',
            row,
          ) as HTMLInputElement
          let correctTimes = querySelector(
            '.check-ddk--correct-times',
            row,
          ) as HTMLInputElement
          let saveButton = querySelector(
            '.save-button',
            row,
          ) as HTMLButtonElement
          let playButton = querySelector(
            '.play-button',
            row,
          ) as HTMLButtonElement

          sampler.textContent = `${sample.sampler_code}\n${sample.is_healthy_normal}`
          totalTimes.value = String(sample.total_times || '')
          correctTimes.value = String(sample.correct_times || '')

          if (totalTimes.value != '' && correctTimes.value != '') {
            row.classList.add(
              sample.checker?.startsWith('ST ') ||
                sample.checker?.startsWith('RA ')
                ? 'double-checked'
                : 'not-double-checked',
            )
          }

          function toNumber(value: string): number | null {
            if (value == '0') return 0
            return +value || null
          }

          saveButton.onclick = async () => {
            if (!checker.value) {
              showError({
                title: 'Cannot save DDK check',
                message: 'missing checker (your name)',
              })
              return
            }
            setButtonText(saveButton, 'Saving')
            try {
              await saveDDKSample({
                body: {
                  action_sample_id: sample.action_sample_id,
                  total_times: toNumber(totalTimes.value),
                  correct_times: toNumber(correctTimes.value),
                  checker: checker.value,
                  action_start_time: sample.action_start_time,
                  action_end_time: sample.action_end_time,
                  segments: sample.segments,
                },
              })
              setButtonText(saveButton, 'Saved')
            } catch (error) {
              setButtonText(saveButton, 'Save')
            }
          }

          playButton.onclick = async () => {
            abortController.abort()
            markStartTime = null
            selectedSample = sample
            updateSegmentText()

            for (let eachRow of row.parentElement!.children) {
              eachRow.classList.remove('active')
            }
            row.classList.add('active')

            audio.src = sample.url
            audio.playbackRate = audioSpeedSlider.valueAsNumber
            audio.play()

            let res = await fetch(audio.src)
            let arrayBuffer = await res.arrayBuffer()
            let audioBuffer = await decodeAudio(arrayBuffer, sampleRate)
            audioData = getMonoAudioData(audioBuffer)
            abortController = new AbortController()
            let spectrogram = drawSpectrogram({
              audioData,
              windowSize,
              hopSize,
              maxFrequency,
              canvas: spectrogramCanvas,
              context: spectrogramContext,
              abortSignal: abortController.signal,
            })
            draw_spectrogram = spectrogram.draw
            initTimeDomainImageData()
            await spectrogram.promise
          }

          checkDDKTableBody.append(row)
        }
        applyFilter()
      }
      checkDDKActionList.appendChild(actionItem)
    }
  }

  checkDDKBtn.onclick = async () => {
    checkDDKDialog.open = !checkDDKDialog.open
    if (!checkDDKDialog.open) return

    checkDDKActionList.textContent = 'Loading DDK action list...'
    checkDDKTableBody.textContent = ''

    await loadActionList()
  }

  refreshButton.onclick = loadActionList
}

wordReadingBtn.onclick = () => {
  wordReadingDialog.open = !wordReadingDialog.open
  if (!wordReadingDialog.open) return

  wordReadingSamplerList.textContent = ''
}

wordReadingDetails.ontoggle = async () => {
  if (!wordReadingDetails.open) return

  let { actions } = await getWordReadingActions({})

  wordReadingWordList.textContent = ''
  for (let action of actions) {
    let actionItem = wordReadingWordItemTemplate.cloneNode(true) as HTMLElement
    actionItem.dataset.status =
      action.done >= action.total ? 'complete' : 'incomplete'
    actionItem.textContent = `${action.name} (${action.done}/${action.total})`
    actionItem.onclick = async () => {
      wordReadingDetails.open = false
      wordSelectIcon.textContent = `${action.name} (${action.done}/${action.total})`
      wordSelectIcon.dataset.status =
        action.done >= action.total ? 'complete' : 'incomplete'
      // Generate word items for the selected word
      const wordName = action.name.split(' ')[0] // Get just the word without the count
      generateWordItems(wordName)
      let { samplers } = await getWordReadingSamples({
        params: { action_id: action.id },
      })
      console.log({ samplers })
      wordReadingSamplerList.textContent = ''
      let itemNode = wordReadingSamplerItemTemplate.cloneNode(true)
      wordReadingSamplerList.appendChild(itemNode)
    }
    wordReadingWordList.appendChild(actionItem)
  }
}

function generateWordItems(word: string) {
  const wordItem = document.querySelector('.word--item') as HTMLElement
  const template = document.querySelector(
    '#wordCharTemplate',
  ) as HTMLTemplateElement
  const chars = Array.from(word)

  // Clear existing content
  wordItem.innerHTML = ''

  // Generate items for each attempt (1st, 2nd, 3rd)
  ;['1st', '2nd', '3rd'].forEach(attempt => {
    chars.forEach(char => {
      const clone = template.content.cloneNode(true) as DocumentFragment
      const label = clone.querySelector('.word-char-label')
      if (label) {
        label.textContent = `${attempt} ${char}`
      }
      wordItem.appendChild(clone)
    })
  })

  // Add the buttons at the end
  const buttonDiv = document.createElement('div')
  buttonDiv.className = 'word--rsbtn'
  buttonDiv.innerHTML = `
    <button id="resetBtn" class="resetBtn" style="background-color: rgb(237, 79, 79)">Reset</button>
    <button id="saveBtn" class="saveBtn" style="background-color: rgb(88, 249, 88)">Save</button>
  `
  wordItem.appendChild(buttonDiv)
}

let normal_number_of_files = 26

let sEMGTypesPromise = getsEMGTypes({})

sEMGBtn.onclick = async () => {
  sEMGDialog.open = !sEMGDialog.open
  if (!sEMGDialog.open) return

  sEMGExistingDiv.textContent = 'Loading...'

  let { types } = await sEMGTypesPromise
  let { subjects } = await getUploadedEMGSamples({})

  sEMGExistingDiv.textContent = ''
  let numberOfSubjectText = text(subjects.length)
  sEMGExistingDiv.appendChild(
    fragment([
      p([`# of subjects: `, numberOfSubjectText]),
      div(
        { className: 'subject--list' },
        subjects.map(subject => {
          let normal = subject.files.length == normal_number_of_files
          let subjectItemNode = div(
            {
              className: 'subject--item ' + (normal ? 'normal' : 'abnormal'),
              dataset: { samplerCode: subject.sampler_code },
            },
            [
              `${subject.sampler_code}: ${subject.files.length} files`,
              button(
                {
                  className: 'delete-button',
                  onclick: async () => {
                    let ans = confirm(
                      `Are you sure to delete samples from ${subject.sampler_code}?`,
                    )
                    if (!ans) {
                      return
                    }
                    await deleteEMGSample({
                      params: { sampler_code: subject.sampler_code },
                    })
                    subjectItemNode.remove()
                    numberOfSubjectText.textContent = String(
                      Number(numberOfSubjectText.textContent) - 1,
                    )
                  },
                },
                [`delete`],
              ),
              details([
                summary([`see files`]),
                div(
                  { className: 'file--list' },
                  subject.files.map(file => {
                    let updateButton = button(
                      {
                        hidden: true,
                        async onclick() {
                          await updateEMGSampleActionType({
                            params: {
                              sample_id: file.sample_id,
                              action_type: actionTypeSelect.value,
                            },
                          })
                          updateButton.hidden = true
                        },
                      },
                      ['update'],
                    )
                    let actionTypeSelect = select(
                      {
                        value: file.action_type,
                        onchange() {
                          updateButton.hidden = false
                        },
                      },
                      types.map(type => option([type])),
                    )
                    return div({ className: 'file--item' }, [
                      span([`${file.filename}`]),
                      actionTypeSelect,
                      updateButton,
                    ])
                  }),
                ),
              ]),
            ],
          )
          return subjectItemNode
        }),
      ),
    ]),
  )
}

sEMGUploadInput.onchange = async () => {
  let files = sEMGUploadInput.files
  if (!files) return

  sEMGUploadDiv.textContent = 'Loading...'

  let { types } = await sEMGTypesPromise

  type SubjectItem = {
    sampler_code: string
    subjectStatusSpan: HTMLSpanElement
    files: {
      file: File
      timestamp: string
      actionTypeSelect: HTMLSelectElement
      uploadStatusSpan: HTMLSpanElement
    }[]
  }

  try {
    // sampler_code -> SubjectItem
    let subject_dict: Record<string, SubjectItem> = {}
    for (let file of files) {
      // e.g. "s016 13_9_2024 11_34_04 am.txt"
      let { sampler_code, timestamp } = parse_sEMG_filename(file.name)
      subject_dict[sampler_code] ??= {
        sampler_code,
        subjectStatusSpan: span(),
        files: [],
      }
      subject_dict[sampler_code].files.push({
        file,
        timestamp,
        actionTypeSelect: select(types.map(type => option([type]))),
        uploadStatusSpan: span(),
      })
    }

    let subjects = Object.values(subject_dict)

    function is_normal(subject: SubjectItem): true | string {
      if (
        sEMGExistingDiv.querySelector(
          `[data-sampler-code="${subject.sampler_code}"]`,
        )
      ) {
        return `already uploaded`
      }
      if (subject.files.length < normal_number_of_files) {
        return `less than ${normal_number_of_files} files`
      }
      if (subject.files.length > normal_number_of_files) {
        return `more than ${normal_number_of_files} files`
      }
      let dates = subject.files.map(file => file.timestamp.split(' ')[0])
      let unique_dates = new Set(dates)
      if (unique_dates.size != 1) {
        return 'not within the same date'
      }
      return true
    }

    let normal_subjects = subjects.filter(
      subject => is_normal(subject) === true,
    )
    let abnormal_subjects = subjects.filter(
      subject => is_normal(subject) !== true,
    )

    function subjectItem(subject: SubjectItem) {
      let normal = is_normal(subject)
      let reason = normal === true ? '' : `(${normal})`
      subject.files.sort((a, b) => a.timestamp.localeCompare(b.timestamp))
      let subjectItemNode = div(
        {
          className:
            'subject--item ' + (normal === true ? 'normal' : 'abnormal'),
        },
        [
          `${subject.sampler_code}: ${subject.files.length} files ${reason} `,
          button(
            {
              className: 'upload-button',
              hidden: normal === true,
              async onclick() {
                let selects =
                  subjectItemNode.querySelectorAll<HTMLSelectElement>(
                    'select[data-timestamp]',
                  )
                let uploaded = 0
                let errors = 0
                let total = selects.length
                for (let select of selects) {
                  let action_type = select.value
                  let timestamp = select.dataset.timestamp
                  let file = subject.files.find(
                    file => file.timestamp == timestamp,
                  )
                  if (!file) {
                    throw new Error('failed to find file')
                  }
                  let file_content = await parse_sEMG_file(file.file)
                  await uploadEMGSample({
                    body: {
                      action_type,
                      sampler_code: subject.sampler_code,
                      sampler_name: file_content.sampler_name,
                      channel_set: file_content.channel_set,
                      session_date: file_content.session_date,
                      session_time: file_content.session_time,
                      start_time: file_content.start_time,
                      end_time: file_content.end_time,
                      rows: file_content.rows,
                    },
                  })
                    .then(() => {
                      uploaded++
                      file.uploadStatusSpan.textContent = '[uploaded]'
                    })
                    .catch(error => {
                      errors++
                      file.uploadStatusSpan.textContent = String(error)
                    })
                    .then(() => {
                      let status =
                        uploaded + errors == total ? 'uploaded' : 'uploading'
                      let message = `[${status}: ${uploaded}/${total}]`
                      if (errors > 0) {
                        message += ` [${errors} errors]`
                      }
                      subject.subjectStatusSpan.textContent = message
                    })
                }
              },
            },
            ['upload'],
          ),
          subject.subjectStatusSpan,
          details({ open: false }, [
            summary([`see files`]),
            div(
              { className: 'file--list' },
              subject.files.map((file, index) => {
                file.actionTypeSelect.value = types[index]
                file.actionTypeSelect.dataset.timestamp = file.timestamp
                let fileItemNode = div({ className: 'file--item' }, [
                  span([`${file.timestamp}`]),
                  file.uploadStatusSpan,
                  button(
                    {
                      hidden: normal === true,
                      onclick() {
                        // auto set the actions
                        let next = fileItemNode.nextElementSibling
                        let value = fileItemNode.querySelector('select')!.value
                        let i = types.indexOf(value)
                        for (; next; i++, next = next.nextElementSibling) {
                          next.querySelector('select')!.value = types[i]
                        }

                        fileItemNode.remove()
                      },
                    },
                    ['skip'],
                  ),
                  file.actionTypeSelect,
                ])
                return fileItemNode
              }),
            ),
          ]),
        ],
      )
      return subjectItemNode
    }

    sEMGUploadDiv.textContent = ''
    sEMGUploadDiv.appendChild(
      fragment([
        p(['# of files: ' + files.length]),
        p(['# of subjects: ' + subjects.length]),
        hr(),
        p(['# of normal subjects: ' + normal_subjects.length]),
        p([
          button(
            {
              async onclick(event) {
                let button = event.target as HTMLButtonElement
                button.textContent = 'Uploading...'
                button.disabled = true

                // TODO show progress
                for (let subject of normal_subjects) {
                  let uploaded = 0
                  let errors = 0
                  for (let file of subject.files) {
                    console.log('parse sEMG file:', file.file.name)
                    let file_content = await parse_sEMG_file(file.file)
                    file.uploadStatusSpan.textContent = '[uploading]'
                    await uploadEMGSample({
                      body: {
                        action_type: file.actionTypeSelect.value,
                        sampler_code: file_content.sampler_code,
                        sampler_name: file_content.sampler_name,
                        channel_set: file_content.channel_set,
                        session_date: file_content.session_date,
                        session_time: file_content.session_time,
                        start_time: file_content.start_time,
                        end_time: file_content.end_time,
                        rows: file_content.rows,
                      },
                    })
                      .then(() => {
                        uploaded++
                        file.uploadStatusSpan.textContent = '[uploaded]'
                      })
                      .catch(error => {
                        errors++
                        file.uploadStatusSpan.textContent = String(error)
                      })
                      .then(() => {
                        let status =
                          uploaded + errors == subject.files.length
                            ? 'uploaded'
                            : 'uploading'
                        let message = `[${status}: ${uploaded}/${subject.files.length}]`
                        if (errors > 0) {
                          message += ` [${errors} errors]`
                        }
                        subject.subjectStatusSpan.textContent = message
                      })
                  }
                }

                button.textContent = 'Uploaded'
                button.disabled = false
              },
            },
            [`upload all normal subjects`],
          ),
        ]),
        div(
          { className: 'subject--list' },
          normal_subjects.map(subject => subjectItem(subject)),
        ),
        hr(),
        p(['# of abnormal subjects: ' + abnormal_subjects.length]),
        div(
          { className: 'subject--list' },
          abnormal_subjects.map(subject => subjectItem(subject)),
        ),
        hr(),
      ]),
    )
  } catch (error) {
    sEMGUploadDiv.textContent = String(error)
  }
}

formProgressBtn.onclick = async () => {
  devDialog.open = !devDialog.open
  if (!devDialog.open) return

  systemDiv.textContent = 'Loading...'

  let json = await getAllFormProgress({})

  const forms = Array.from(new Set(json.items.map(item => item.form)))

  function formatFormName(form: string) {
    if (form == 'sampler_demographic') {
      return 'Demographic'
    }
    if (form.endsWith('_form')) {
      return form.replace('_form', '').toUpperCase()
    }
    return form
  }

  const items = json.items.map(item => {
    let node = div({ className: 'form-progress--item' }, [
      `[${item.sampler_code}] ${formatFormName(item.form)}`,
      ul(item.fields.split(',').map(field => li([field]))),
    ])
    return { node, item }
  })

  systemDiv.textContent = ''
  systemDiv.appendChild(
    fragment([
      h2(['Form Progress']),
      p(['Pending Items: ', json.items.length]),
      div(
        { className: 'form-progress--form-checkbox-list' },
        forms.map(form =>
          label({ className: 'form-progress--form-checkbox-label' }, [
            input({
              type: 'checkbox',
              name: form,
              checked: true,
              onchange(event) {
                let input = event.target as HTMLInputElement
                items.forEach(item => {
                  if (item.item.form == form) {
                    item.node.hidden = !input.checked
                  }
                })
              },
            }),
            span([formatFormName(form)]),
          ]),
        ),
      ),
      div(
        { className: 'form-progress--list' },
        items.map(item => item.node),
      ),
    ]),
  )
}

checkVersionBtn.onclick = async () => {
  alert('client version: ' + client_version)
  let json = await checkVersion({ body: { client_version } })
  alert('server version: ' + json.server_version)
}

checkSpaceBtn.onclick = async () => {
  devDialog.open = !devDialog.open
  if (!devDialog.open) return

  systemDiv.textContent = 'Loading...'

  let diskSpace = await getDiskSpace({})

  systemDiv.textContent = ''
  systemDiv.appendChild(
    fragment([
      h2(['System Stats']),
      div([
        p([`Disk capacity: ${diskSpace.system.size}`]),
        p([`Disk space used: ${diskSpace.system.used}`]),
        p([`Disk space available: ${diskSpace.system.available}`]),
      ]),

      h2(['Sampler Stats']),
      p([`Total video files: ${format_byte(diskSpace.overview.total_size)}`]),
      p([
        `Average video files: ${format_byte(diskSpace.overview.total_size / diskSpace.overview.count)}`,
      ]),
      diskSpace.samplers.length == 0
        ? ''
        : table([
            thead([tr([th(['Sampler']), th(['Total Size'])])]),
            tbody(
              diskSpace.samplers.map(sampler =>
                tr([
                  td([sampler.code]),
                  td([format_byte(sampler.total_size, 0)]),
                ]),
              ),
            ),
          ]),

      h2(['Action Stats']),
      table([
        thead([tr([th(['Action']), th(['Average Size'])])]),
        tbody(
          diskSpace.actions.map(action =>
            tr([
              td([action.name]),
              td([format_byte(action.total_size / action.count, 0)]),
            ]),
          ),
        ),
      ]),
    ]),
  )
}

async function searchSamplers() {
  let { samplers } = await getSamplerList({
    query: { keyword: samplerListSearch.value },
  })
  samplers.sort((a, b) => a.id - b.id)

  samplerList.textContent = ''
  for (let sampler of samplers) {
    let samplerItem = samplerItemTemplate.cloneNode(true) as HTMLElement

    for (let summary of samplerItem.querySelectorAll('summary')) {
      if (summary.childNodes.length != 1) continue
      let text = summary.childNodes[0]
      if (!(text instanceof Text)) continue
      let str = text.textContent
      if (!str) continue
      text.textContent = str.trim()
    }

    samplerItem.dataset.id = sampler.id.toString()
    samplerItem.dataset.code = sampler.code

    updateSamplerFormStatus(samplerItem)

    querySelector('.sampler-item--title', samplerItem).textContent =
      `Sampler ${sampler.code} ${sampler.name_zh ? `(${sampler.name_zh})` : ''}`

    samplerList.appendChild(samplerItem)
  }
}

let searchTimer: ReturnType<typeof setTimeout> | null = null
samplerListSearch.oninput = () => {
  if (!samplerListSearch.value) {
    return
  }
  if (searchTimer) {
    clearTimeout(searchTimer)
  }
  searchTimer = setTimeout(searchSamplers, 200)
}

samplerBtn.onclick = async () => {
  samplerDialog.open = true
  samplerList.textContent = 'Loading...'
  samplerListSearch.value = samplerInput.value

  await searchSamplers()
}

function genLoadSamplerForm(options: {
  formName: string
  attach(args: { form: HTMLFormElement; sampler_code: string }): {
    loadFormData(): Promise<void>
    saveFormData(): Promise<void>
  }
}) {
  async function loadSamplerForm(event: Event) {
    let detail = event.target as HTMLDetailsElement
    if (!detail.open) {
      return
    }
    let samplerItem = detail.closest<HTMLElement>('.sampler-item')
    if (!samplerItem) {
      throw new Error('failed to find sampler_item from details element')
    }
    let sampler_code = samplerItem.dataset.code
    if (!sampler_code) {
      throw new Error('failed to find sampler_code from details element')
    }

    let saveBtn = querySelector<HTMLButtonElement>(
      '.sampler-item--save-btn',
      detail,
    )
    setButtonText(saveBtn, 'Loading...')
    saveBtn.disabled = true

    let form = saveBtn.form!

    let methods = options.attach({ form, sampler_code })

    let result = await methods.loadFormData().catch(error => {
      submitError(error as Error)
      showError({
        title: 'Form Error',
        message: [`Failed to load ${options.formName}`, String(error)],
      })
      return 'failed'
    })
    if (result === 'failed') {
      return
    }

    form.onsubmit = async event => {
      event.preventDefault()

      setButtonText(saveBtn, 'Saving...')
      saveBtn.disabled = true

      try {
        await methods.saveFormData()
        await updateSamplerFormStatus(samplerItem)
        setButtonText(saveBtn, 'Saved')
      } catch (error) {
        submitError(error as Error)
        showError({
          title: 'Form Error',
          message: [`Failed to submit ${options.formName}`, String(error)],
        })
        setButtonText(saveBtn, 'Error')
      }

      saveBtn.disabled = false
    }

    setButtonText(saveBtn, 'Save ' + options.formName)
    saveBtn.disabled = false
  }
  return loadSamplerForm
}

let loadDemographicForm = genLoadSamplerForm({
  formName: 'Demographic Form',
  attach: ({ form, sampler_code }) => {
    if (!form.querySelector('input')) {
      form.appendChild(demographicFormTemplate.content.cloneNode(true))
    }
    return {
      async loadFormData() {
        let json = await getSamplerDemographicForm({
          params: { code: sampler_code },
        })
        let sampler = json.sampler

        for (let input of form.querySelectorAll<HTMLInputElement>('[id]')) {
          input.name = input.id
        }

        for (let label of form.querySelectorAll('.checkbox-label')) {
          let input = label.querySelector('input')!
          let span = label.querySelector('span')!
          input.value = span.textContent!
        }

        querySelector<HTMLSelectElement>('#is_healthy_normal', form).value =
          sampler.is_healthy_normal || ''
        querySelector<HTMLInputElement>('#name_zh', form).value =
          sampler.name_zh || ''
        querySelector<HTMLInputElement>('#gender', form).value =
          sampler.gender || ''
        querySelector<HTMLInputElement>('#gender_others', form).value =
          sampler.gender_others || ''
        querySelector<HTMLInputElement>('#nationality', form).value =
          sampler.nationality || ''
        querySelector<HTMLInputElement>('#date_of_birth', form).value =
          sampler.date_of_birth || ''
        querySelector<HTMLInputElement>('#state_of_employment', form).value =
          sampler.state_of_employment || ''
        querySelector<HTMLInputElement>(
          '#state_of_employment_others',
          form,
        ).value = sampler.state_of_employment_others || ''
        querySelector<HTMLInputElement>('#occupation', form).value =
          sampler.occupation || ''
        querySelector<HTMLInputElement>('#economic_status', form).value =
          sampler.economic_status || ''
        querySelector<HTMLInputElement>('#marital_status', form).value =
          sampler.marital_status || ''
        querySelector<HTMLInputElement>('#marital_status_others', form).value =
          sampler.marital_status_others || ''
        querySelector<HTMLInputElement>('#residential_type', form).value =
          sampler.residential_type || ''
        querySelector<HTMLInputElement>(
          '#level_of_dependence_in_adl',
          form,
        ).value = sampler.level_of_dependence_in_adl || ''
        querySelector<HTMLInputElement>('#education_level', form).value =
          sampler.education_level || ''
        {
          let select = querySelector<HTMLSelectElement>('#literacy', form)
          select.value = sampler.literacy || ''

          let input = querySelector<HTMLInputElement>('#literacy_year', form)
          input.value = sampler.literacy_year?.toString() || ''

          let extra_field = input.closest('label')!

          function check() {
            extra_field.hidden = select.value != 'literate'
          }
          select.addEventListener('change', check)
          check()
        }
        sampler.medical_history?.forEach(value => {
          querySelector<HTMLInputElement>(
            `input[type="checkbox"][name="medical_history"][value="${value}"]`,
            form,
          ).checked = true
        })
        querySelector<HTMLInputElement>('#medical_history_others', form).value =
          sampler.medical_history_others || ''
        querySelector<HTMLInputElement>('#stroke_onset_date_year', form).value =
          sampler.stroke_onset_date_year?.toString() || ''
        querySelector<HTMLInputElement>(
          '#stroke_onset_date_month',
          form,
        ).value = sampler.stroke_onset_date_month?.toString() || ''
        querySelector<HTMLInputElement>('#stroke_onset_date_day', form).value =
          sampler.stroke_onset_date_day?.toString() || ''
        querySelector<HTMLInputElement>('#num_of_times_of_stroke', form).value =
          sampler.num_of_times_of_stroke?.toString() || ''
        querySelector<HTMLInputElement>('#hemiparesis', form).value =
          sampler.hemiparesis || ''
        sampler.stroke_subtype?.forEach(value => {
          querySelector<HTMLInputElement>(
            `input[type="checkbox"][name="stroke_subtype"][value="${value}"]`,
            form,
          ).checked = true
        })
        querySelector<HTMLInputElement>('#stroke_subtype_others', form).value =
          sampler.stroke_subtype_others || ''
        querySelector<HTMLSelectElement>(
          '#use_of_denture_occlusion',
          form,
        ).value = sampler.use_of_denture_occlusion || ''
        querySelector<HTMLInputElement>(
          '#num_of_occluded_teeth_pair',
          form,
        ).value = sampler.num_of_occluded_teeth_pair?.toString() || ''
        querySelector<HTMLInputElement>('#moca_score', form).value =
          sampler.moca_score?.toString() || ''
        querySelector<HTMLInputElement>(
          '#moca_corrected_percentile',
          form,
        ).value = sampler.moca_corrected_percentile?.toString() || ''
        querySelector<HTMLInputElement>('#diet_consumed_liquid', form).value =
          sampler.diet_consumed_liquid || ''
        querySelector<HTMLInputElement>('#diet_consumed_solid', form).value =
          sampler.diet_consumed_solid || ''
        querySelector<HTMLInputElement>('#diet_consumed_remarks', form).value =
          sampler.diet_consumed_remarks || ''
        querySelector<HTMLInputElement>(
          '#inclusion_in_main_study',
          form,
        ).value = sampler.inclusion_in_main_study || ''

        for (let e of form.querySelectorAll('option[value="others"]')) {
          let field = e.closest('.field')!
          let select = field.querySelector('select')!
          let input = field.querySelector('input')!
          function check() {
            input.hidden = select.value != 'others'
          }
          select.addEventListener('change', check)
          check()
        }
      },
      async saveFormData() {
        let formData = new FormData(form)
        function getBoolean(key: string): boolean {
          let value = formData.get(key)
          if (value == 'on') return true
          if (value == null) return false
          throw new Error('invalid form data, key: ' + key)
        }
        function getString(key: string): null {
          let value = formData.get(key)
          if (value == null || typeof value == 'string') {
            return (value as null) || null
          }
          throw new Error('invalid form data, key: ' + key)
        }
        function getAllString<T extends string>(key: string): T[] {
          let value = formData.getAll(key)
          if (value == null) return []
          for (let v of value) {
            if (typeof v != 'string') {
              console.error('invalid form data, key:', key + ', value:', v)
              throw new Error('invalid form data')
            }
          }
          return value as T[]
        }
        await saveSamplerDemographic({
          body: {
            code: sampler_code,
            is_healthy_normal: getString('is_healthy_normal'),
            name_zh: getString('name_zh'),
            gender: getString('gender'),
            gender_others: getString('gender_others'),
            nationality: getString('nationality'),
            date_of_birth: getString('date_of_birth'),
            state_of_employment: getString('state_of_employment'),
            state_of_employment_others: getString('state_of_employment_others'),
            occupation: getString('occupation'),
            economic_status: getString('economic_status'),
            marital_status: getString('marital_status'),
            marital_status_others: getString('marital_status_others'),
            residential_type: getString('residential_type'),
            level_of_dependence_in_adl: getString('level_of_dependence_in_adl'),
            education_level: getString('education_level'),
            literacy: getString('literacy'),
            literacy_year: getString('literacy_year'),
            medical_history: getAllString('medical_history'),
            medical_history_others: getString('medical_history_others'),
            stroke_onset_date_year: getString('stroke_onset_date_year'),
            stroke_onset_date_month: getString('stroke_onset_date_month'),
            stroke_onset_date_day: getString('stroke_onset_date_day'),
            num_of_times_of_stroke: getString('num_of_times_of_stroke'),
            hemiparesis: getString('hemiparesis'),
            stroke_subtype: getAllString('stroke_subtype'),
            stroke_subtype_others: getString('stroke_subtype_others'),
            use_of_denture_occlusion: getString('use_of_denture_occlusion'),
            num_of_occluded_teeth_pair: getString('num_of_occluded_teeth_pair'),
            moca_score: getString('moca_score'),
            moca_corrected_percentile: getString('moca_corrected_percentile'),
            diet_consumed_liquid: getString('diet_consumed_liquid'),
            diet_consumed_solid: getString('diet_consumed_solid'),
            diet_consumed_remarks: getString('diet_consumed_remarks'),
            inclusion_in_main_study: getString('inclusion_in_main_study'),
          },
        })
      },
    }
  },
})

let loadEat10Form = genLoadSamplerForm({
  formName: 'EAT-10 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let fieldList = querySelector<HTMLDivElement>('.fieldList', form)
      let totalScore = querySelector<HTMLSpanElement>(
        '#eat10_total_score',
        form,
      )
      function calcTotalScore() {
        totalScore.textContent = '-'
        let acc = 0
        let n = 0
        let max = 0
        let names = new Set(
          Array.from(
            form.querySelectorAll<HTMLInputElement>('[name]'),
            input => input.name,
          ),
        )
        for (let name of names) {
          let input = form.elements[name as any] as HTMLInputElement
          if (input.value == '') {
            continue
          }
          n++
          acc += +input.value
          max += 4
        }
        if (n == names.size) {
          totalScore.textContent = `${acc} / ${max} (completed)`
        } else {
          totalScore.textContent = `${acc} / ${max} (incomplete)`
        }
      }
      try {
        fieldList.textContent = 'Loading...'
        let json = await getEat10Form({
          params: { code: sampler_code },
        })
        fieldList.textContent = ''
        for (let question of json.questions) {
          let name = 'q' + question.id
          let field = eat10FieldTemplate.cloneNode(true) as HTMLDivElement
          querySelector<HTMLParagraphElement>('.question', field).textContent =
            `[Q${question.id}] ${question.question}`
          field.querySelectorAll('input').forEach(input => {
            input.name = name
            input.onchange = calcTotalScore
          })
          fieldList.appendChild(field)
          form[name].value = question.severity
        }
        calcTotalScore()
      } catch (error) {
        fieldList.textContent = String(error)
      }
    },
    async saveFormData() {
      let responses = []
      let formData = new FormData(form)
      for (let [name, value] of formData.entries()) {
        // e.g. "q1" -> 1
        let question_id = +name.slice(1)
        let severity = value as any
        responses.push({
          question_id,
          severity,
        })
      }
      await saveEat10Form({
        params: { code: sampler_code },
        body: {
          responses,
        },
      })
    },
  }),
})

let loadOhip14Form = genLoadSamplerForm({
  formName: 'OHIP-14 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let fieldList = querySelector<HTMLDivElement>('.fieldList', form)
      try {
        fieldList.textContent = 'Loading...'
        let json = await getOhip14Form({
          params: { code: sampler_code },
        })
        fieldList.textContent = ''
        for (let question of json.questions) {
          let name = 'q' + question.id
          let field = ohip14FieldTemplate.cloneNode(true) as HTMLDivElement
          querySelector<HTMLParagraphElement>('.question', field).textContent =
            `[Q${question.id}] ${question.question}`
          field.querySelectorAll('input').forEach(input => {
            input.name = name
          })
          fieldList.appendChild(field)
          form[name].value = question.frequency
        }
      } catch (error) {
        fieldList.textContent = String(error)
      }
    },
    async saveFormData() {
      let responses = []
      let formData = new FormData(form)
      for (let [name, value] of formData.entries()) {
        // e.g. "q1" -> 1
        let question_id = +name.slice(1)
        let frequency = value as any
        responses.push({
          question_id,
          frequency,
        })
      }
      await saveOhip14Form({
        params: { code: sampler_code },
        body: {
          responses,
        },
      })
    },
  }),
})

async function initWordList(options: {
  type: 'is_animal' | 'is_fruit' | 'is_transport'
  dataList: HTMLDataListElement
  field: HTMLDivElement
  words: { content: string; order: number }[]
  hints: {
    content: string
    is_fruit: null | 0
    is_transport: null | 0
    is_animal: null | 0
  }[]
}) {
  let { type, dataList, field } = options

  let words_json = await getWords({ query: { type } })

  type State = CheckWordOutput['state']

  let words: Record<string, State> = {}

  // Populate auto-complete list
  dataList.textContent = ''
  for (let word of words_json.words) {
    let option = document.createElement('option')
    option.value = word
    dataList.appendChild(option)
    words[word] = 'correct'
  }
  for (let hint of options.hints) {
    let option = document.createElement('option')
    let word = hint.content
    option.value = word
    dataList.appendChild(option)
    switch (hint[type]) {
      case null:
        words[word] = 'default'
        continue
      case 0:
        words[word] = 'incorrect'
        continue
    }
  }

  // Populate static fields
  let inputItems = querySelector<HTMLDivElement>('.input-items', field)
  let wordList = querySelector<HTMLDivElement>('[data-list="words"]', field)
  let field_all = querySelector<HTMLSpanElement>('[data-field="all"]', field)
  let field_repeated = querySelector<HTMLSpanElement>(
    '[data-field="repeated"]',
    field,
  )
  let field_incorrect = querySelector<HTMLSpanElement>(
    '[data-field="incorrect"]',
    field,
  )
  let field_correct = querySelector<HTMLSpanElement>(
    '[data-field="correct"]',
    field,
  )
  let field_score = querySelector<HTMLSpanElement>(
    '[data-field="score"]',
    field,
  )

  async function checkWords() {
    let inputs = Array.from(
      inputItems.querySelectorAll<HTMLInputElement>('input'),
    )
    let total = 0
    let repeated = 0
    // let correct = 0
    let wrong = 0
    let seen = new Set<string>()
    wordList.textContent = ''
    let placeholderButton = document.createElement('button')
    placeholderButton.style.width = '1px'
    setButtonText(placeholderButton, '.')
    wordList.appendChild(placeholderButton)
    for (let input of inputs) {
      let word = input.value.trim()
      if (!word) continue
      total++
      if (seen.has(word)) {
        repeated++
        continue
      }
      seen.add(word)

      // check word state
      let state = words[word]
      if (!state) {
        let json = await checkWord({ query: { type, word } })
        state = json.state
        words[word] = state
      }
      switch (state) {
        case 'correct':
          // correct++
          break
        case 'incorrect':
          wrong++
          break
        case 'default':
          // unknown word, to be marked by the user
          wrong++
          break
      }

      // show the word button
      let button = document.createElement('button')
      button.type = 'button'
      setButtonText(button, word)
      button.dataset.state = state
      button.dataset.word = word
      button.onclick = () => {
        switch (button.dataset.state) {
          case 'correct':
            button.dataset.state = 'incorrect'
            words[word] = 'incorrect'
            break
          case 'incorrect':
            button.dataset.state = 'default'
            words[word] = 'default'
            break
          case 'default':
            button.dataset.state = 'correct'
            words[word] = 'correct'
            break
        }
        checkWords()
      }
      placeholderButton.remove()
      wordList.appendChild(button)
    }
    let correct = total - repeated - wrong
    if (correct < 0) correct = 0
    field_all.textContent = total.toString()
    field_repeated.textContent = repeated.toString()
    field_incorrect.textContent = wrong.toString()
    field_correct.textContent = correct.toString()
    let score = correct * 0.5
    if (score > 9) score = 9
    field_score.textContent = score.toFixed(1)
    placeholderButton.remove()
  }

  function initItems() {
    inputItems.textContent = ''
    function updateLabels() {
      for (let i = 0; i < inputItems.children.length; i++) {
        let item = inputItems.children[i]
        let span = querySelector<HTMLSpanElement>('span', item)
        span.textContent = `${i + 1}. `
      }
    }
    function addEmptyItem() {
      let items = inputItems.querySelectorAll<HTMLElement>('[data-order]')
      let maxOrder =
        items.length == 0 ? 0 : +items[items.length - 1].dataset.order!
      return addItem({ content: '', order: maxOrder + 1 })
    }
    function addItem(word: { content: string; order: number }) {
      let item = multiInputItemTemplate.cloneNode(true) as HTMLDivElement
      let input = querySelector<HTMLInputElement>('input', item)
      let addBeforeBtn = querySelector<HTMLButtonElement>('.add-item-btn', item)
      let removeBtn = querySelector<HTMLButtonElement>('.remove-item-btn', item)
      input.value = word.content
      input.dataset.order = word.order.toString()
      input.setAttribute('list', dataList.id)
      input.oninput = checkInput
      addBeforeBtn.onclick = () => {
        let before =
          item.previousElementSibling?.querySelector('input')?.dataset.order
        let after = +input.dataset.order!
        if (before) {
          let mid = (+before + after) / 2
          inputItems.insertBefore(addItem({ content: '', order: mid }), item)
          if (+before == mid || mid == after) {
            inputItems
              .querySelectorAll<HTMLInputElement>('[data-order]')
              .forEach((input, index) => {
                input.dataset.order = (index + 1).toString()
              })
          }
        } else {
          inputItems.insertBefore(
            addItem({ content: '', order: after - 1 }),
            item,
          )
        }
        updateLabels()
      }
      removeBtn.onclick = () => {
        if (inputItems.childElementCount == 1) {
          input.value = ''
        } else {
          item.remove()
          updateLabels()
        }
        checkWords()
      }
      inputItems.appendChild(item)
      return item
    }
    function checkInput(event: Event) {
      let input = event.currentTarget as HTMLInputElement
      let currentItem = input.closest<HTMLDivElement>('.inline-label')!
      let lastItem = inputItems.children[inputItems.children.length - 1]
      if (currentItem != lastItem) {
        checkWords()
        return
      }
      if (input.value) {
        addEmptyItem()
        updateLabels()
        checkWords()
      }
    }
    for (let word of options.words) {
      addItem(word)
    }
    addEmptyItem()
    updateLabels()
  }

  initItems()
  checkWords()
}

function getWordState(field: HTMLElement, word: string) {
  if (!word) return null
  let button = querySelector(`[data-word="${word}"][data-state]`, field)
  switch (button.dataset.state) {
    case 'correct':
      return true
    case 'incorrect':
      return false
    default:
      return null
  }
}

let loadA2Form = genLoadSamplerForm({
  formName: 'A2 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let json = await getSamplerA2Form({ params: { code: sampler_code } })
      form.a2_repetitions_pa.value = json.formData.a2_repetitions_pa
      form.a2_repetitions_ta.value = json.formData.a2_repetitions_ta
      form.a2_repetitions_ka.value = json.formData.a2_repetitions_ka
      form.a2_repetitions_pataka.value = json.formData.a2_repetitions_pataka
    },
    async saveFormData() {
      function getNumberOrNull(key: string): number | null {
        let value = form[key].value
        if (value === '') return null
        return Number(value)
      }

      await saveSamplerA2Form({
        params: { code: sampler_code },
        body: {
          a2_repetitions_pa: getNumberOrNull('a2_repetitions_pa'),
          a2_repetitions_ta: getNumberOrNull('a2_repetitions_ta'),
          a2_repetitions_ka: getNumberOrNull('a2_repetitions_ka'),
          a2_repetitions_pataka: getNumberOrNull('a2_repetitions_pataka'),
        },
      })
    },
  }),
})

let loadS1Form = genLoadSamplerForm({
  formName: 'S1 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      console.log('load s1 form')

      let fruitField = querySelector<HTMLDivElement>(
        '[data-field="fruit"]',
        form,
      )
      let transportField = querySelector<HTMLDivElement>(
        '[data-field="transport"]',
        form,
      )

      let json = await getSamplerS1Form({ params: { code: sampler_code } })

      form.fruits_confirmed.checked = json.formData.fruits_confirmed
      form.transportation_confirmed.checked =
        json.formData.transportation_confirmed

      await initWordList({
        type: 'is_fruit',
        dataList: fruitDataList,
        field: fruitField,
        words: json.formData.fruits,
        hints: json.fruit_hints,
      })

      await initWordList({
        type: 'is_transport',
        dataList: transportDataList,
        field: transportField,
        words: json.formData.transports,
        hints: json.transport_hints,
      })
    },
    async saveFormData() {
      let fruitField = querySelector<HTMLDivElement>(
        '.field[data-field="fruit"]',
        form,
      )
      let fruits = Array.from(
        fruitField.querySelectorAll<HTMLInputElement>('.input-items input'),
        input => {
          return {
            content: input.value,
            order: +input.dataset.order!,
            is_fruit: getWordState(fruitField, input.value),
          }
        },
      )

      let transportField = querySelector<HTMLDivElement>(
        '.field[data-field="transport"]',
        form,
      )
      let transports = Array.from(
        transportField.querySelectorAll<HTMLInputElement>('.input-items input'),
        input => {
          return {
            content: input.value,
            order: +input.dataset.order!,
            is_transport: getWordState(transportField, input.value),
          }
        },
      )

      await saveSamplerS1Form({
        params: { code: sampler_code },
        body: {
          fruits,
          transports,
          // fruits_correct: form.s1_fruits_correct.valueAsNumber,
          // transportation_correct: form.s1_transportation_correct.valueAsNumber,
          fruits_confirmed: form.fruits_confirmed.checked,
          transportation_confirmed: form.transportation_confirmed.checked,
        },
      })
    },
  }),
})

let loadS2Form = genLoadSamplerForm({
  formName: 'S2 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      for (let select of form.querySelectorAll<HTMLSelectElement>(
        `.checkbox-label select`,
      )) {
        select.disabled = true
      }
      let json = await getSamplerS2Form({ params: { code: sampler_code } })
      type Key = keyof typeof json.formData
      let keys = Object.keys(json.formData) as Key[]
      for (let key of keys) {
        let select = querySelector<HTMLSelectElement>(
          `.checkbox-label select[data-key="${key}"]`,
          form,
        )
        if (!select) {
          throw new Error(`select box not found, key: ${key}`)
        }
        select.value = json.formData[key] || ''
        select.disabled = false
      }
    },
    async saveFormData() {
      function getValue(
        key: keyof SaveSamplerS2FormInput['body'],
      ): 'yes' | 'partial' | 'no' | null {
        let select = querySelector<HTMLSelectElement>(
          `.checkbox-label select[data-key="${key}"]`,
          form,
        )
        let value = select.value
        if (value == '') return null
        if (value == 'yes') return 'yes'
        if (value == 'partial') return 'partial'
        if (value == 'no') return 'no'
        throw new Error(
          `invalid partial checkbox value, key: ${key}, value: ${value}`,
        )
      }
      await saveSamplerS2Form({
        params: { code: sampler_code },
        body: {
          time: getValue('time'),
          setting_location: getValue('setting_location'),
          characters: getValue('characters'),
          introduction: getValue('introduction'),
          plot: getValue('plot'),
          conflict: getValue('conflict'),
          resolution_to_conflict: getValue('resolution_to_conflict'),
          conclusion: getValue('conclusion'),
          use_of_connectives: getValue('use_of_connectives'),
          use_of_complex_sentences: getValue('use_of_complex_sentences'),
          use_of_vocabularies: getValue('use_of_vocabularies'),
        },
      })
    },
  }),
})

let loadS3Form = genLoadSamplerForm({
  formName: 'S3 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let json = await getSamplerS3Form({ params: { code: sampler_code } })
      form.s3_dry_swallow.value = json.formData.s3_dry_swallow
    },
    async saveFormData() {
      function getNumberOrNull(key: string): number | null {
        let value = form[key].value
        if (value === '') return null
        return Number(value)
      }

      await saveSamplerS3Form({
        params: { code: sampler_code },
        body: {
          s3_dry_swallow: getNumberOrNull('s3_dry_swallow'),
        },
      })
    },
  }),
})

let loadS8Form = genLoadSamplerForm({
  formName: 'S8: MOCA-5',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let json = await getSamplerS8Form({ params: { code: sampler_code } })

      // Populate the auto-complete list
      let field = querySelector<HTMLDivElement>(
        '.field[data-field="animal"]',
        form,
      )
      // await initWordList({
      //   type: 'is_animal',
      //   dataList: animalDataList,
      //   field,
      //   words: json.formData.animals,
      //   hints: json.hints,
      // })

      // Populate static fields
      form.read_face_1.value = json.formData.read_face_1
      form.read_silk_1.value = json.formData.read_silk_1
      form.read_church_1.value = json.formData.read_church_1
      form.read_flower_1.value = json.formData.read_flower_1
      form.read_red_1.value = json.formData.read_red_1
      form.read_face_2.value = json.formData.read_face_2
      form.read_silk_2.value = json.formData.read_silk_2
      form.read_church_2.value = json.formData.read_church_2
      form.read_flower_2.value = json.formData.read_flower_2
      form.read_red_2.value = json.formData.read_red_2
      form.fluency_total_word.value = json.formData.fluency_total_word
      form.fluency_wrong_word.value = json.formData.fluency_wrong_word
      form.fluency_repeat_word.value = json.formData.fluency_repeat_word
      form.orientation_day.value = json.formData.orientation_day
      form.orientation_month.value = json.formData.orientation_month
      form.orientation_year.value = json.formData.orientation_year
      form.orientation_weekday.value = json.formData.orientation_weekday
      form.orientation_location.value = json.formData.orientation_location
      form.orientation_region.value = json.formData.orientation_region
      form.recall_face.value = json.formData.recall_face
      form.recall_silk.value = json.formData.recall_silk
      form.recall_church.value = json.formData.recall_church
      form.recall_flower.value = json.formData.recall_flower
      form.recall_red.value = json.formData.recall_red
      form.category_hint_face.value = json.formData.category_hint_face
      form.category_hint_silk.value = json.formData.category_hint_silk
      form.category_hint_church.value = json.formData.category_hint_church
      form.category_hint_flower.value = json.formData.category_hint_flower
      form.category_hint_red.value = json.formData.category_hint_red
      form.multiple_choice_face.value = json.formData.multiple_choice_face
      form.multiple_choice_silk.value = json.formData.multiple_choice_silk
      form.multiple_choice_church.value = json.formData.multiple_choice_church
      form.multiple_choice_flower.value = json.formData.multiple_choice_flower
      form.multiple_choice_red.value = json.formData.multiple_choice_red

      let fluencyCorrectWord = querySelector<HTMLSpanElement>(
        '#fluency_correct_word',
        form,
      )
      let fluencyScore = querySelector<HTMLSpanElement>('#fluency_score', form)
      function updateFluencyCorrectWord() {
        let total = +form.fluency_total_word.value
        let wrong = +form.fluency_wrong_word.value
        let repeat = +form.fluency_repeat_word.value
        let correct = Math.max(0, total - wrong - repeat)
        let score = Math.max(0, Math.min(9, correct * 0.5))
        fluencyCorrectWord.textContent = correct.toString()
        fluencyScore.textContent = score.toFixed(1)
      }
      updateFluencyCorrectWord()
      form.fluency_total_word.oninput = updateFluencyCorrectWord
      form.fluency_wrong_word.oninput = updateFluencyCorrectWord
      form.fluency_repeat_word.oninput = updateFluencyCorrectWord

      let recallScore = querySelector<HTMLSpanElement>(
        '[data-field="recall_score"]',
        form,
      )
      let categoryHintScore = querySelector<HTMLSpanElement>(
        '[data-field="category_hint_score"]',
        form,
      )
      let multipleChoiceScore = querySelector<HTMLSpanElement>(
        '[data-field="multiple_choice_score"]',
        form,
      )
      let recallTotalScore = querySelector<HTMLSpanElement>(
        '[data-field="recall_total_score"]',
        form,
      )
      let recallDelayScore = querySelector<HTMLSpanElement>(
        '[data-field="recall_delay_score"]',
        form,
      )
      let selects = form.querySelectorAll<HTMLSelectElement>(
        '[data-field="recall"] .inline-select-container-group .word-list .word-item select',
      )
      for (let select of selects) {
        select.onchange = updateRecallScore
      }
      function countScore(from: number, to: number) {
        let acc = 0
        for (let i = from; i < to; i++) {
          if (selects[i].value == 'true') {
            acc++
          }
        }
        return acc
      }
      function updateRecallScore() {
        let a = countScore(0, 5)
        recallScore.textContent = a.toString()
        categoryHintScore.textContent = countScore(5, 10).toString()
        multipleChoiceScore.textContent = countScore(10, 15).toString()
        let b = 0
        for (let i = 0; i < 5; i++) {
          for (let t = 0; t < 3; t++) {
            let index = i + t * 5
            if (selects[index].value == 'true') {
              b++
              break
            }
          }
        }
        recallTotalScore.textContent = b.toString()
        recallDelayScore.textContent = (a + b).toString()
      }
      updateRecallScore()
    },
    async saveFormData() {
      function getValue(key: keyof SaveSamplerS8FormInput['body']) {
        let value = form[key].value
        switch (value) {
          case 'true':
            return true
          case 'false':
            return false
          default:
            return null
        }
      }

      let animalField = querySelector('.field[data-field="animal"]', form)
      let animals = Array.from(
        animalField.querySelectorAll<HTMLInputElement>('.input-items input'),
        input => {
          return {
            content: input.value,
            order: +input.dataset.order!,
            is_animal: getWordState(animalField, input.value),
          }
        },
      )

      await saveSamplerS8Form({
        params: { code: sampler_code },
        body: {
          read_face_1: getValue('read_face_1'),
          read_silk_1: getValue('read_silk_1'),
          read_church_1: getValue('read_church_1'),
          read_flower_1: getValue('read_flower_1'),
          read_red_1: getValue('read_red_1'),
          read_face_2: getValue('read_face_2'),
          read_silk_2: getValue('read_silk_2'),
          read_church_2: getValue('read_church_2'),
          read_flower_2: getValue('read_flower_2'),
          read_red_2: getValue('read_red_2'),
          fluency_total_word: form.fluency_total_word.valueAsNumber,
          fluency_wrong_word: form.fluency_wrong_word.valueAsNumber,
          fluency_repeat_word: form.fluency_repeat_word.valueAsNumber,
          // animals,
          orientation_day: getValue('orientation_day'),
          orientation_month: getValue('orientation_month'),
          orientation_year: getValue('orientation_year'),
          orientation_weekday: getValue('orientation_weekday'),
          orientation_location: getValue('orientation_location'),
          orientation_region: getValue('orientation_region'),
          recall_face: getValue('recall_face'),
          recall_silk: getValue('recall_silk'),
          recall_church: getValue('recall_church'),
          recall_flower: getValue('recall_flower'),
          recall_red: getValue('recall_red'),
          category_hint_face: getValue('category_hint_face'),
          category_hint_silk: getValue('category_hint_silk'),
          category_hint_church: getValue('category_hint_church'),
          category_hint_flower: getValue('category_hint_flower'),
          category_hint_red: getValue('category_hint_red'),
          multiple_choice_face: getValue('multiple_choice_face'),
          multiple_choice_silk: getValue('multiple_choice_silk'),
          multiple_choice_church: getValue('multiple_choice_church'),
          multiple_choice_flower: getValue('multiple_choice_flower'),
          multiple_choice_red: getValue('multiple_choice_red'),
        },
      })
    },
  }),
})

let loadB3Form = genLoadSamplerForm({
  formName: 'B3 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let json = await getSamplerB3Form({ params: { code: sampler_code } })
      form.reading_mg_dL.value = json.formData.reading_mg_dL
    },
    async saveFormData() {
      function getNumberOrNull(key: string): number | null {
        let value = form[key].value
        if (value === '') return null
        return Number(value)
      }
      await saveSamplerB3Form({
        params: { code: sampler_code },
        body: {
          reading_mg_dL: getNumberOrNull('reading_mg_dL'),
        },
      })
    },
  }),
})

let loadC3Form = genLoadSamplerForm({
  formName: 'C3 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let json = await getSamplerC3Form({ params: { code: sampler_code } })
      form.times.value = json.formData.times
    },
    async saveFormData() {
      function getNumberOrNull(key: string): number | null {
        let value = form[key].value
        if (value === '') return null
        return Number(value)
      }
      await saveSamplerC3Form({
        params: { code: sampler_code },
        body: {
          times: getNumberOrNull('times'),
        },
      })
    },
  }),
})

let loadC4Form = genLoadSamplerForm({
  formName: 'C4 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let json = await getSamplerC4Form({ params: { code: sampler_code } })
      form.liquid.value = json.formData.liquid || ''
    },
    async saveFormData() {
      await saveSamplerC4Form({
        params: { code: sampler_code },
        body: {
          liquid: form.liquid.value || null,
        },
      })
    },
  }),
})

let loadD2Form = genLoadSamplerForm({
  formName: 'D2 Form',
  attach: ({ form, sampler_code }) => ({
    async loadFormData() {
      let json = await getSamplerD2Form({ params: { code: sampler_code } })
      form.low_to_high.value = json.formData.low_to_high
      form.high_to_low.value = json.formData.high_to_low
    },
    async saveFormData() {
      function getValue(key: keyof SaveSamplerD2FormInput['body']) {
        let value = form[key].value
        if (value === '') return null
        if (value === 'wfl') return 'wfl'
        if (value === 'reduced_range') return 'reduced_range'
        if (value === 'monopitch') return 'monopitch'
        throw new Error(
          `invalid partial checkbox value, key: ${key}, value: ${value}`,
        )
      }
      await saveSamplerD2Form({
        params: { code: sampler_code },
        body: {
          low_to_high: getValue('low_to_high'),
          high_to_low: getValue('high_to_low'),
        },
      })
    },
  }),
})

let loadTomForm = genLoadSamplerForm({
  formName: 'Tom Form',
  attach: ({ form, sampler_code }) => {
    form.querySelectorAll<HTMLInputElement>('input[id]').forEach(input => {
      input.name = input.id
    })
    let fieldList = querySelector<HTMLDivElement>('.fieldList', form)
    let keys: (keyof GetSamplerTomFormOutput['formData'])[] = [
      'tongue_strength_score',
      'tongue_rom_score',
      'tongue_coordination_score',
      'lips_strength_score',
      'lips_rom_score',
      'lips_coordination_score',
      'jaw_strength_score',
      'jaw_rom_score',
      'jaw_coordination_score',
      'articulation_score',
      'prosody_score',
      'resonance_score',
      'phonation_score',
      'respiration_score',
      'oral_dysphagia_score',
      'pharyngeal_dysphagia_score',
    ]
    function setupOverallField(key: keyof GetSamplerTomFormOutput['formData']) {
      let input = querySelector<HTMLInputElement>(`input[name="${key}"]`, form)
      let checkbox = querySelector<HTMLInputElement>(
        `input[name="${key}_ua"]`,
        form,
      )
      let lastValue = ''
      checkbox.onchange = () => {
        lastValue ||= input.value
        input.disabled = checkbox.checked
        if (checkbox.checked) {
          input.value = ''
        } else {
          input.value = lastValue
        }
      }
      return {
        set(score: number | null) {
          lastValue ||= input.value
          input.disabled = score === -1
          checkbox.checked = score === -1
          if (score === null || score === -1) {
            input.value = ''
          } else {
            input.value = score.toString()
          }
        },
        get(): number | null {
          if (checkbox.checked) return -1
          let value = input.value
          if (value == '') return null
          return value as any as number
        },
      }
    }
    let dysarthria_impairment_score = setupOverallField(
      'dysarthria_impairment_score',
    )
    let dysphagia_impairment_score = setupOverallField(
      'dysphagia_impairment_score',
    )
    return {
      async loadFormData() {
        fieldList.textContent = 'Loading...'

        let json = await getSamplerTomForm({ params: { code: sampler_code } })

        fieldList.textContent = ''

        dysarthria_impairment_score.set(
          json.formData.dysarthria_impairment_score,
        )
        dysphagia_impairment_score.set(json.formData.dysphagia_impairment_score)

        for (let key of keys) {
          let field = tomFieldTemplate.cloneNode(true) as HTMLDivElement
          querySelector<HTMLLabelElement>('.question', field).textContent = key
            .replace('_rom', '_ROM')
            .split('_')
            .map(s => s[0].toUpperCase() + s.slice(1))
            .join(' ')
          field
            .querySelectorAll<HTMLInputElement>('input[type="radio"]')
            .forEach(input => (input.name = key))
          fieldList.appendChild(field)
          form[key].value = json.formData[key]
        }
      },
      async saveFormData() {
        function getValue(key: keyof SaveSamplerTomFormInput['body']) {
          let value = form[key].value
          if (value === '') return null
          return value
        }
        await saveSamplerTomForm({
          params: { code: sampler_code },
          body: {
            dysarthria_impairment_score: dysarthria_impairment_score.get(),
            dysphagia_impairment_score: dysphagia_impairment_score.get(),
            tongue_strength_score: getValue('tongue_strength_score'),
            tongue_rom_score: getValue('tongue_rom_score'),
            tongue_coordination_score: getValue('tongue_coordination_score'),
            lips_strength_score: getValue('lips_strength_score'),
            lips_rom_score: getValue('lips_rom_score'),
            lips_coordination_score: getValue('lips_coordination_score'),
            jaw_strength_score: getValue('jaw_strength_score'),
            jaw_rom_score: getValue('jaw_rom_score'),
            jaw_coordination_score: getValue('jaw_coordination_score'),
            articulation_score: getValue('articulation_score'),
            prosody_score: getValue('prosody_score'),
            resonance_score: getValue('resonance_score'),
            phonation_score: getValue('phonation_score'),
            respiration_score: getValue('respiration_score'),
            oral_dysphagia_score: getValue('oral_dysphagia_score'),
            pharyngeal_dysphagia_score: getValue('pharyngeal_dysphagia_score'),
          },
        })
      },
    }
  },
})

Object.assign(window, {
  loadDemographicForm,
  loadEat10Form,
  loadOhip14Form,
  loadA2Form,
  loadS1Form,
  loadS2Form,
  loadS3Form,
  loadS8Form,
  loadB3Form,
  loadC3Form,
  loadC4Form,
  loadD2Form,
  loadTomForm,
})

devBtn.onclick = () => {
  devContainer.classList.toggle('active')
}

function setAllowAction(allowed: boolean) {
  startBtn.disabled = !allowed
  selectFileBtn.disabled = !allowed
}
selectFileBtn.disabled = true

async function checkSamplerInput() {
  samplerBtn.disabled = !samplerInput.value
  if (!samplerInput.value) {
    setAllowAction(false)
    return
  }
  let json = await checkSamplerCode({ params: { code: samplerInput.value } })
  if (!json.found) {
    setStatusMessage('Sampler code not registered')
    setAllowAction(false)
    return
  }
  setStatusMessage('Sampler code matched')
  if (!selectedAction) {
    setStatusMessage('Please choose a action to start.')
    return
  }
  setAllowAction(true)
}

samplerInput.addEventListener('change', checkSamplerInput)
checkSamplerInput()

async function startRecordAction(action: SelectedAction) {
  setUIState('started')
  actionCamera.startCamera(action)
  cameraControlBtn.disabled = true
  playAudio('record-started.mp3')
}

async function selectActionFile(action: SelectedAction) {
  uploadFileBtn.onclick = () => {}
  let [file] = await selectFile({
    accept: 'video/*,audio/*',
  })
  if (!file) return

  // fix invalid file type
  if (!file.type && file.name.endsWith('.quicktime')) {
    file = new File([file], file.name, {
      lastModified: file.lastModified,
      type: 'video/quicktime',
    })
  }

  // ensure file type is video
  if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
    let message = `unknown file type: ${file.type}, filename: ${file.name}`
    submitError(new Error(message))
    showError({
      title: 'Invalid action file',
      message,
    })
    return
  }

  let dataUrl = URL.createObjectURL(file)
  video.muted = false
  video.controls = true
  video.src = dataUrl
  video.play()
  uploadFileBtn.hidden = false
  uploadFileBtn.onclick = async () => {
    video.removeAttribute('src')
    video.pause()
    URL.revokeObjectURL(dataUrl)
    await saveFile(action, file)
  }
}

finishBtn.addEventListener('click', () => {
  setStatusMessage('Finished Recording')
  actionCamera.stopCamera('complete')
})

cancelBtn.addEventListener('click', () => {
  setStatusMessage('Cancelled Recording')
  actionCamera.stopCamera('cancel')
})

function setUIState(mode: 'started' | 'stopped') {
  startBtn.disabled = mode == 'started'
  selectVideosBtn.hidden = mode == 'started'
  selectFileBtn.hidden = mode == 'started'
  selectFileBtn.disabled = mode == 'started'
  uploadFileBtn.hidden = true
  finishBtn.disabled = mode == 'stopped'
  cancelBtn.disabled = mode == 'stopped'
  cameraControlBtn.disabled = mode == 'started'
  prevBtn.hidden = mode == 'started'
  nextBtn.hidden = mode == 'started'
  finishBtn.hidden = mode == 'stopped'
  cancelBtn.hidden = mode == 'stopped'
}

function selectAction(action: Action) {
  selectedAction = action
  actionContainer.hidden = false
  globalActionName.textContent = action.name
  globalActionDesc.textContent = action.desc
  setStatusMessage('Please click start.')
  cameraControlBtn.disabled = false
  if (samplerInput.value != '') {
    setUIState('stopped')
  }
  startBtn.onclick = () => startRecordAction(action)
  selectFileBtn.onclick = () => selectActionFile(action)
  let index = actions_list.indexOf(action)
  prevBtn.disabled = index == 0
  nextBtn.disabled = index == actions_list.length - 1
}

function setStatusMessage(message: string) {
  console.log('setStatusMessage', message)
  statusMessage.textContent = message
  statusMessageContainer.hidden = false
}

function setBoundingBoxMessage(message: string) {
  boundingBoxMessage.textContent = message
  boundingBoxMessage.hidden = !message
}

function detectVideoMimeType() {
  const mimeTypes = [
    // Ordered list of MIME types to check for compatibility
    'video/webm',
    'video/mp4',
  ]

  // Loop through the mimeTypes and return the first supported type
  for (const mimeType of mimeTypes) {
    if (MediaRecorder.isTypeSupported(mimeType)) {
      console.log('[detectVideoMimeType] using mime type:', mimeType)
      return mimeType
    }
  }

  alert('media recorder unsupported')
  throw new Error('media recorder unsupported')
}

class ActionCamera {
  streamPromise?: Promise<MediaStream>
  recorder?: ActionRecorder
  detectFaceTimer?: number
  outOfBoundStartTime?: number

  getOutOfBoundDuration() {
    if (!this.outOfBoundStartTime) {
      return 0
    }
    return Date.now() - this.outOfBoundStartTime
  }

  async startCamera(action: SelectedAction) {
    await this.stopCurrentStream()

    setBoundingBoxMessage('Loading face detector...')
    let faceLandmarker = await getFaceLandmarker({ runningMode: 'VIDEO' })

    let resolutions = ['1920x1080', '2560x1440']

    const facingMode = front ? 'user' : 'environment'
    let accSizes: Size[] = []
    let testingSize: Size | null = null
    let testingError: Error | null = null
    function reportProgress() {
      let lines: string[] = []
      if (testingSize) {
        lines.push(`testing size: ${testingSize.width}x${testingSize.height}`)
      }
      if (testingError) {
        lines.push(`testing error: ${testingError.message}`)
      }
      if (accSizes.length > 0) {
        lines.push(
          `available sizes: ${accSizes
            .map(size => `${size.width}x${size.height}`)
            .join(', ')}`,
        )
      }
      setStatusMessage(lines.join(' | '))
    }
    setStatusMessage('testing camera size')
    let sizes = await getAvailableVideoSizes({
      facingMode,
      onSize(size) {
        accSizes.push(size)
        reportProgress()
      },
      onTest(size) {
        testingError = null
        testingSize = size
        reportProgress()
      },
      onError(error, size) {
        testingError = error
        testingSize = size
        reportProgress()
      },
    })
    sizes.sort((a, b) => b.area - a.area)
    console.log('sizes:', sizes)
    setStatusMessage(
      'available sizes: ' +
        (sizes.map(size => `${size.width}x${size.height}`).join(', ') ||
          'none?'),
    )
    function pickReferenceSize() {
      if (sizes.length == 0) {
        throw new Error('no available video resolutions')
      }
      let index = action.voice_only
        ? // for voice-only actions, use lower resolution
          2
        : // for non voice-only actions, use higher resolution
          1
      while (index >= sizes.length) {
        index--
      }
      return sizes[index]
    }
    let referenceSize = pickReferenceSize()
    let testSize = {
      width: referenceSize.width,
      height: referenceSize.height + 10,
    }

    setBoundingBoxMessage('loading camera...')
    this.streamPromise = navigator.mediaDevices.getUserMedia({
      video: {
        facingMode,
        width: { min: testSize.width },
        height: { min: testSize.height },
      },
      audio: true,
    })
    this.streamPromise.catch(error => {
      submitError(error)
      showError({
        title: 'Camera Error',
        message: [`Failed to get camera stream:`, String(error)],
      })
    })
    let stream = await this.streamPromise

    await new Promise(resolve => setTimeout(resolve, 2000))

    video.onloadeddata = () => {
      countDownContainer.hidden = false
      setBoundingBoxMessage('')
      this.detectFace(faceLandmarker, action)
    }
    video.muted = true
    video.controls = false
    video.removeAttribute('src')
    video.srcObject = stream
    video.play()
    canvas.height = parseFloat(video.style.height)
    canvas.hidden = false
    setUIState('started')
  }

  async stopCamera(reason: 'complete' | 'cancel') {
    countDownContainer.hidden = true
    setUIState('stopped')
    setBoundingBoxMessage('')
    canvas.hidden = true
    this.stopRecorder(reason)
    await this.stopCurrentStream()
  }

  async stopCurrentStream() {
    if (this.detectFaceTimer) {
      cancelAnimationFrame(this.detectFaceTimer)
      this.detectFaceTimer = undefined
    }
    if (this.streamPromise) {
      let p = this.streamPromise
      this.streamPromise = undefined
      let stream = await p
      for (let track of stream.getTracks()) {
        track.stop()
        stream.removeTrack(track)
      }
    }
  }

  async detectFace(faceLandmarker: FaceLandmarker, action: SelectedAction) {
    let videoRect = video.getBoundingClientRect()

    // canvas.width = video.videoWidth
    canvas.width = videoRect.width
    // canvas.height = video.videoHeight
    canvas.height = videoRect.height

    context.font = '50px Arial'
    context.fillStyle = 'red'

    //OuterBox
    // Calculate rectangle dimensions based on canvas size
    let outerWidthRate = 1 / 1.2
    let outerHeightRate = 1 / 1.5

    const rectWidthOuter = canvas.width * outerWidthRate
    const rectHeightOuter = canvas.height * outerHeightRate

    // Calculate rectangle position to center it
    const rectXOuter = (canvas.width - rectWidthOuter) / 2
    const rectYOuter = (canvas.height - rectHeightOuter) / 2

    context.strokeStyle = 'rgba(0, 255, 0, 0.9)' // Set border color
    context.lineWidth = 8 // Set border width
    context.strokeRect(rectXOuter, rectYOuter, rectWidthOuter, rectHeightOuter)

    //InnerBox
    // Calculate rectangle dimensions based on canvas size
    const rectWidthInner = (canvas.width * outerWidthRate) / 10 //  6
    const rectHeightInner = (canvas.height * outerHeightRate) / 10 //  4.5

    // Calculate rectangle position to center it
    const rectXInner = (canvas.width - rectWidthInner) / 2
    const rectYInner = (canvas.height - rectHeightInner) / 2

    context.strokeStyle = 'rgba(255, 0, 0, 0.9)' // Set border color
    context.lineWidth = 5 // Set border width
    context.strokeRect(rectXInner, rectYInner, rectWidthInner, rectHeightInner)

    let results = detectFaceLandmarks(faceLandmarker, video)

    // context.clearRect(0, 0, canvas.width, canvas.height)
    let top = Number.MAX_SAFE_INTEGER
    let right = Number.MAX_SAFE_INTEGER
    let bottom = Number.MIN_SAFE_INTEGER
    let left = Number.MIN_SAFE_INTEGER

    for (const landmarks of results.faceLandmarks) {
      for (let landmark of landmarks) {
        let yTop = landmark.y * canvas.height
        let yBottom = landmark.y * canvas.height
        let xRight = landmark.x * canvas.width
        let xLeft = landmark.x * canvas.width
        if (yTop < top) top = yTop
        if (yBottom > bottom) bottom = yBottom
        if (xRight < right) right = xRight
        if (xLeft > left) left = xLeft
      }
    }

    let withinTheSquare: boolean
    if (action.voice_only) {
      withinTheSquare = false
      if (!this.recorder) {
        this.startRecorder(action)
      }
    } else if (
      bottom == Number.MAX_SAFE_INTEGER ||
      right == Number.MAX_SAFE_INTEGER ||
      left <= 0 ||
      top <= 0
    ) {
      withinTheSquare = false
      setBoundingBoxMessage('User out of Camera')
      if (!this.outOfBoundStartTime) {
        this.outOfBoundStartTime = Date.now()
        console.log('out of bound timer started')
      }
    } else if (
      right < rectXOuter &&
      left > rectXOuter + rectWidthOuter &&
      top < rectYOuter &&
      bottom > rectYOuter + rectHeightOuter
    ) {
      setBoundingBoxMessage(
        'Please keep the face in the centre of the Green Rectangle.',
      )
      withinTheSquare = false
      if (!this.outOfBoundStartTime) {
        this.outOfBoundStartTime = Date.now()
        console.log('out of bound timer started')
      }
    } else if (
      right < rectXOuter ||
      left > rectXOuter + rectWidthOuter ||
      top < rectYOuter ||
      bottom > rectYOuter + rectHeightOuter
    ) {
      setBoundingBoxMessage('Please keep the face within the Green Rectangle.')
      withinTheSquare = false
      if (!this.outOfBoundStartTime) {
        this.outOfBoundStartTime = Date.now()
        console.log('out of bound timer started')
      }
    } else if (
      !(right < rectXInner && left > rectXInner + rectWidthInner) ||
      !(top < rectYInner && bottom > rectYInner + rectHeightInner)
    ) {
      setBoundingBoxMessage('Closer')
      withinTheSquare = false
      if (!this.outOfBoundStartTime) {
        this.outOfBoundStartTime = Date.now()
        console.log('out of bound timer started')
      }
    } else {
      withinTheSquare = true
      setBoundingBoxMessage('')
      this.outOfBoundStartTime = undefined
      if (!this.recorder) {
        this.startRecorder(action)
      }
    }

    let target_duration = Math.ceil(selectedAction!.duration * 1.5)
    if (!target_duration) {
      showError({
        title: 'Data Error',
        message: `target duration not set for action #${selectedAction!.id}`,
      })
      return
    }
    let duration = this.recorder?.getDuration() || 0

    countDown.textContent = String(
      target_duration - Math.floor(duration / 1000),
    )

    let out_bound_duration = this.getOutOfBoundDuration()
    let buffer_second = 2
    let minimum_second = 5
    if (
      out_bound_duration >= buffer_second * 1000 &&
      duration < minimum_second * 1000
    ) {
      this.stopRecorder('cancel')
    }

    if (duration >= target_duration * 1000) {
      await this.stopCamera('complete')
      return
    } else if (actionCamera.recorder) {
      setStatusMessage('Recording...')
    } else {
      setStatusMessage('Not Recording')
    }

    boxContainer.style.height = videoRect.height + 'px'
    boxContainer.style.width = videoRect.width + 'px'
    boxContainer.style.margin = 'auto'

    for (const landmarks of results.faceLandmarks) {
      // break
      // drawingUtils.drawConnectors(
      //   landmarks,
      //   FaceLandmarker.FACE_LANDMARKS_TESSELATION,
      //   { color: "#C0C0C070", lineWidth: 1 }
      // );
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
      //   drawingUtils.drawConnectors(
      //     landmarks,
      //     FaceLandmarker.FACE_LANDMARKS_LIPS,
      //     { color: "#E0E0E0" }
      //   );
      //   drawingUtils.drawConnectors(
      //     landmarks,
      //     FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
      //     { color: "#FF3030" }
      //   );
      //   drawingUtils.drawConnectors(
      //     landmarks,
      //     FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
      //     { color: "#30FF30" }
      //   );
      // }
    }

    this.detectFaceTimer = requestAnimationFrame(() =>
      this.detectFace(faceLandmarker, action),
    )
  }

  async startRecorder(action: SelectedAction) {
    this.stopRecorder('cancel')
    if (!this.streamPromise) return
    setBoundingBoxMessage('waiting video stream')
    let stream = await this.streamPromise
    setBoundingBoxMessage('')
    this.recorder = new ActionRecorder(action, stream)
  }

  stopRecorder(reason: 'cancel' | 'complete') {
    if (!this.recorder) return
    if (reason == 'complete') {
      this.recorder.complete()
    } else {
      this.recorder.cancel()
    }
    this.recorder = undefined
  }
}

class ActionRecorder {
  mediaRecorder: MediaRecorder
  buffer: Blob[] = []
  isCompleted = false
  isWaitingData = false
  startTime = Date.now()
  saveTimer?: ReturnType<typeof setTimeout>

  constructor(
    public action: SelectedAction,
    private stream: MediaStream,
  ) {
    let options: MediaRecorderOptions = {
      mimeType: detectVideoMimeType(),
    }
    if (/iPhone/i.test(navigator.userAgent)) {
      if (action.voice_only) {
        options.videoBitsPerSecond = 1024 * 1024
      }
    }
    this.mediaRecorder = new MediaRecorder(this.stream, options)
    this.mediaRecorder.ondataavailable = event => {
      this.buffer.push(event.data)
      if (this.isWaitingData) {
        this.deferredSave()
      }
    }
    this.mediaRecorder.onstop = () => {
      if (!this.isCompleted) return
      this.isWaitingData = this.buffer.length == 0
      if (!this.isWaitingData) {
        this.deferredSave()
      }
    }
    this.mediaRecorder.start()
  }

  getDuration() {
    return Date.now() - this.startTime
  }

  cancel() {
    this.isCompleted = false
    this.mediaRecorder.stop()
  }

  complete() {
    this.isCompleted = true
    this.mediaRecorder.stop()
  }

  private deferredSave() {
    // defer the saving for iPhone compat
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
    }
    this.saveTimer = setTimeout(() => this.save(), 800)
  }

  private async save() {
    let blob = new Blob(this.buffer, { type: this.mediaRecorder.mimeType })
    await saveFile(this.action, blob)
  }
}

async function saveFile(action: SelectedAction, blob: Blob | File) {
  // e.g. "video/webm;codecs=vp8,opus"
  console.log('save video type:', blob.type)

  setStatusMessage('Saving video...')

  let videoStorage: VideoStorage
  let videoRow: VideoRow
  try {
    videoStorage = await videoStoragePromise
    videoRow = await videoStorage.storeVideo({
      action_id: action.id,
      sampler_code: samplerInput.value,
      video_blob: blob,
      original_filename: blob instanceof File ? blob.name : null,
    })
  } catch (error) {
    submitError(error as Error)
    showError({
      title: 'Storage Error',
      message: [`Failed to save video locally:`, String(error)],
    })
    return
  }

  async function runInBackground() {
    // setStatusMessage('Uploading record...')
    // canvas.hidden = true
    setBoundingBoxMessage('')

    await uploadVideoRow(videoRow, {
      update_status: setStatusMessage,
    })
    await videoStorage.delVideo(videoRow.id)

    // setStatusMessage('Uploaded video.')
    playAudio('upload-finished.mp3')
  }

  runInBackground().catch(error => {
    submitError(error)
  })
}

const context = canvas.getContext('2d')!
if (!context) {
  console.error('Failed to get 2D context for the canvas.')
  throw new Error('canvas not supported')
}
const drawingUtils = new DrawingUtils(context)
if (!drawingUtils) {
  throw new Error('drawingUtils failed')
}

let actionCamera = new ActionCamera()

function cloneElement<T extends HTMLElement>(element: T): T {
  return element.cloneNode(true) as T
}

function playAudio(
  filename:
    | 'record-started.mp3'
    | 'record-finished.mp3'
    | 'upload-finished.mp3'
    | 'upload-failed.mp3',
) {
  let skipAudio = true
  if (skipAudio) {
    return
  }
  console.log('playAudio:', filename)
  audio.src = '/audios/' + filename
  audio.play()
}

/* fix for iPhone button no-padding */
for (let button of document.querySelectorAll('button')) {
  patchButton(button)
}

function patchButton(button: HTMLButtonElement, flag?: 'small') {
  let span = document.createElement('span')
  span.innerText = button.innerText.trim()
  button.textContent = ''
  button.appendChild(span)
  span.style.display = 'inline-block'
  span.style.fontSize = '1rem'
  span.style.padding = '0.5rem 0.75rem'
  button.style.padding = '0'
  if (flag == 'small') {
    span.style.fontSize = '0.8rem'
    span.style.padding = '0.25rem 0.5rem'
  }
}

function setButtonText(
  button: HTMLButtonElement,
  text: string,
  flag?: 'small',
) {
  button.textContent = text
  patchButton(button, flag)
}

// function hasResponsesS1(form: HTMLFormElement): [number, number] {
//   const fruitsList = form.querySelector('[data-list="fruits"]')
//   const transportsList = form.querySelector('[data-list="transports"]')

//   const fruitLabels = fruitsList?.querySelectorAll('.inline-label')?.length || 0
//   const transportLabels =
//     transportsList?.querySelectorAll('.inline-label')?.length || 0

//   // More than 1 because there's always 1 default label for input
//   return [fruitLabels, transportLabels]
// }

async function updateSamplerFormStatus(samplerItem: HTMLElement) {
  let sampler_code = samplerItem.dataset.code
  if (!sampler_code) {
    showError({ title: 'Form Status Error', message: ['Missing sampler_code'] })
    return
  }
  const json = await getSamplerFormStatus({
    params: { code: sampler_code },
  })

  type Status = 'completed' | 'not-started' | 'not-completed'

  let forms = samplerItem.querySelectorAll<HTMLElement>(`[data-form]`)
  for (let form of forms) {
    let name = form.dataset.form
    let fields = json.forms.find(item => item.form == name)?.fields
    let status: Status
    if (!fields) {
      status = 'completed'
    } else if (fields == 'all' || fields.startsWith('0/')) {
      status = 'not-started'
    } else {
      status = 'not-completed'
    }
    form.dataset.status = status
  }
}

if (is_local && !location.search.includes('mode=')) {
  // scoreAnalysisBtn.onclick(null as any)
  checkDDKBtn.onclick(null as any)
}
