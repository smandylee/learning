import {
  FaceLandmarker,
  FilesetResolver,
  DrawingUtils,
} from '@mediapipe/tasks-vision'
import { checkVersion, registerDevice, reportError } from './api/device'
import { binArrayBy } from '@beenotung/tslib/array'
import {
  addNewAction,
  deleteAction,
  getActions,
  GetActionsOutput,
  getCompletedActionIds,
  markActionSampleFinal,
  submitActionSample,
  updateAction,
  updateActionSampleRemark,
} from './api/action'
import {
  UploadFilesOutput,
  UploadedFile,
  uploadFiles,
} from './api/upload-files'
import { checkSamplerCode } from './api/sampler'
import { fileToBase64String, selectVideo } from '@beenotung/tslib/file'
import { checkAdminPassword } from './api/auth'
import { client_version } from './client-version'
import { showInfoToast } from './alert'
import { later } from '@beenotung/tslib/async/wait'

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
    await reportError({
      body: {
        error: String(error),
        name: error.name,
        message: error.message,
        stack: error.stack,
        client_version,
      },
    })
  } catch (error) {
    statusMessage.textContent = String(error)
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
    statusMessage.textContent = String(error)
    throw error
  }
}

let video = querySelector('#camVideo') as HTMLVideoElement
let checkVersionBtn = querySelector('#checkVersionBtn') as HTMLButtonElement
let startBtn = querySelector('#startBtn') as HTMLButtonElement
let finishBtn = querySelector('#finishBtn') as HTMLButtonElement
let cancelBtn = querySelector('#cancelBtn') as HTMLButtonElement
let globalActionName = querySelector('#actionName') as HTMLElement
let globalActionDesc = querySelector('#actionDesc') as HTMLElement
let samplerInput = querySelector('#samplerInput') as HTMLInputElement
let boxContainer = querySelector('.boxContainer') as HTMLElement
let message = querySelector('#message') as HTMLDivElement
let canvas = querySelector('#output_canvas') as HTMLCanvasElement
let countDown = querySelector('.countDown') as HTMLElement
let statusMessage = querySelector('#statusMessage') as HTMLElement
let selectVideosBtn = querySelector('#selectVideosBtn') as HTMLButtonElement
let actionDialog = querySelector('#actionDialog') as HTMLDialogElement
let closeActionsBtn = querySelector('#closeActionsBtn') as HTMLButtonElement
let editActionsBtn = querySelector('#editActionsBtn') as HTMLButtonElement
let cardGroupList = querySelector('.card-group-list') as HTMLElement
let cameraControl = querySelector('#cameraControl') as HTMLButtonElement
let audio = querySelector('#audio-player') as HTMLAudioElement
let prevBtn = querySelector('#prevBtn') as HTMLButtonElement
let nextBtn = querySelector('#nextBtn') as HTMLButtonElement


let cardListGroupItemTemplate = querySelector('.card-group-item', cardGroupList)
let cardTemplate = querySelector('.card', cardListGroupItemTemplate)

cardGroupList.textContent = 'Loading...'

samplerInput.value = localStorage.getItem('sampler') || ''

type SelectedAction = GetActionsOutput['actions'][number]

let selectedCategory: null | string = null

let selectedAction: null | SelectedAction = null
startBtn.disabled = true
let selectedAction_idx: number = 0

type Action = GetActionsOutput['actions'][number]

type ActionGroup = {
  category: string
  actions: Action[]
}

prevBtn.addEventListener('click', () => {
  selectedAction_idx = selectedAction_idx - 1
  console.log('current idx: ', selectedAction_idx)
  selectedAction = actions_list[selectedAction_idx]
  if (selectedAction) {
    globalActionName.innerHTML = selectedAction.name.toString();
    globalActionDesc.innerHTML = selectedAction.desc.toString();
  } else {
    globalActionName.innerHTML = '';
    globalActionDesc.innerHTML = '';
  }
})

nextBtn.addEventListener('click', () => {
  selectedAction_idx = selectedAction_idx + 1
  console.log('current idx: ', selectedAction_idx)
  selectedAction = actions_list[selectedAction_idx]
  if (selectedAction) {
    globalActionName.innerHTML = selectedAction.name.toString();
    globalActionDesc.innerHTML = selectedAction.desc.toString();
  } else {
    globalActionName.innerHTML = '';
    globalActionDesc.innerHTML = '';
  }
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
let actions_list: any = null
async function loadActionList() {
  let { completed_actions } = await loadCompletedActions()

  let { actions } = await getActions({})
  actions_list = actions
  console.log('actions_list: ', actions_list)
  cardGroupList.innerHTML = ''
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
    function findIndexByActionName(actions: Action[], name: string): number {
      console.log('findIndexByActionName called')
      console.log('action[]: ', actions)
      console.log('name: ', name)
      let index = actions.findIndex(action => action.name === name);
      console.log('index: ', index)
      return index;
    }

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

      editBtn.addEventListener('click', () => {
        console.log('editBtn is clicked.')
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
        console.log('saveBtn is clicked.')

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
        checkVersionBtn.hidden = true
        selectedAction = action
        selectedAction_idx = findIndexByActionName(actions_list, action.name)
        console.log("idx", selectedAction_idx)
        console.log('prev action: ', actions_list[selectedAction_idx - 1])
        console.log('next action: ', actions_list[selectedAction_idx + 1])
        startBtn.onclick = () => startRecordAction(action)

        if (samplerInput.value != '') {
          setUIState('stopped')
        }

        statusMessage.innerHTML = 'Please click start.'
        globalActionName.innerHTML = action.name
        globalActionDesc.innerHTML = action.desc
        actionDialog.open = false
        cameraControl.disabled = false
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

      for (let record of records) {
        let recordItem = recordItemTemplate.cloneNode(true) as HTMLElement

        if (record.mark_final_time) {
          recordItem.classList.add('final')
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

        querySelector('.record--mark-button', recordItem).onclick =
          async () => {
            await markActionSampleFinal({
              params: { record_id: record.record_id },
            })
            recordList
              .querySelectorAll('.record--item')
              .forEach(item => item.classList.remove('final'))
            recordItem.classList.add('final')
          }

        recordList.appendChild(recordItem)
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
cameraControl.addEventListener('click', () => {
  let display_text = front ? 'front' : 'back'
  console.log('Camera currently is ' + display_text)
  front = !front
  display_text = front ? 'front' : 'back'
  cameraControl.textContent = 'Now: ' + display_text
  console.log('Camera switch to ' + display_text)

  if (!front) {
    video.classList.add('anti-mirror')
    canvas.classList.add('anti-mirror')
  } else {
    video.classList.remove('anti-mirror')
    canvas.classList.remove('anti-mirror')
  }
})

closeActionsBtn.addEventListener('click', () => {
  actionDialog.open = false
})

let faceLandmarkerPromise = createFaceLandmarker()
let runningMode: 'IMAGE' | 'VIDEO' = 'IMAGE'

async function createFaceLandmarker() {
  console.log('createFaceLandmarker() run successfully')
  const filesetResolver = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm',
  )
  return await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      delegate: 'GPU',
    },
    outputFaceBlendshapes: true,
    runningMode,
    numFaces: 1,
  })
}

checkVersionBtn.onclick = async () => {
  alert('client version: ' + client_version)
  let json = await checkVersion({ body: { client_version } })
  alert('server version: ' + json.server_version)
}

samplerInput.addEventListener('change', async () => {
  if (!samplerInput.value) {
    startBtn.disabled = true
    return
  }
  let json = await checkSamplerCode({ params: { code: samplerInput.value } })
  if (!json.found) {
    statusMessage.innerHTML = 'Sampler code not registered'
    startBtn.disabled = true
    return
  }
  statusMessage.innerHTML = 'Sampler code matched'
  if (!selectedAction) {
    statusMessage.innerHTML = 'Please choose a action to start.'
    return
  }
  startBtn.disabled = false
})

async function startRecordAction(action: SelectedAction) {
  setUIState('started')
  actionCamera.startCamera(action)
  cameraControl.disabled = true
  playAudio('record-started.mp3')
}

finishBtn.addEventListener('click', () => {
  actionCamera.stopCamera('complete')
})

cancelBtn.addEventListener('click', () => {
  actionCamera.stopCamera('cancel')
  statusMessage.innerHTML = 'Not Recording'

})

function setUIState(mode: 'started' | 'stopped') {
  startBtn.disabled = mode == 'started'
  finishBtn.disabled = mode == 'stopped'
  cancelBtn.disabled = mode == 'stopped'
  cameraControl.disabled = mode == 'started'
  prevBtn.hidden = mode == 'started'
  nextBtn.hidden = mode == 'started'
  finishBtn.hidden = mode == 'stopped'
  cancelBtn.hidden = mode == 'stopped'
}

function detectVideoMimeType() {
  if (MediaRecorder.isTypeSupported('video/webm')) {
    return 'video/webm'
  }
  if (MediaRecorder.isTypeSupported('video/mp4')) {
    return 'video/mp4'
  }
  alert('media recorder unsupported')
  throw new Error('media recorder unsupported')
}

class ActionCamera {
  streamPromise?: Promise<MediaStream>
  recorder?: ActionRecorder
  detectFaceTimer?: any
  outOfBoundTimer?: any

  getDuration() {
    return Date.now() - this.outOfBoundTimer || 0
  }

  async startCamera(action: SelectedAction) {
    this.stopCamera('cancel')
    this.streamPromise = navigator.mediaDevices.getUserMedia({
      video: { facingMode: front ? 'user' : 'environment' },
      audio: true,
    })

    let stream = await this.streamPromise
    video.onloadeddata = () => {
      this.detectFace(action)
    }
    video.srcObject = stream
    canvas.height = parseFloat(video.style.height)
    canvas.hidden = false
    message.hidden = false
    setUIState('started')
  }

  async stopCamera(reason: 'complete' | 'cancel') {
    setUIState('stopped')
    message.hidden = true
    canvas.hidden = true
    this.stopRecorder(reason)
    if (this.detectFaceTimer) {
      cancelAnimationFrame(this.detectFaceTimer)
    }
    if (this.streamPromise) {
      let stream = await this.streamPromise
      for (let track of stream.getTracks()) {
        track.stop()
      }
    }
  }

  async detectFace(action: SelectedAction) {
    let faceLandmarker = await faceLandmarkerPromise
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

    if (runningMode === 'IMAGE') {
      runningMode = 'VIDEO'
      await faceLandmarker.setOptions({ runningMode: runningMode })
    }
    let startTimeMs = performance.now()
    let results = faceLandmarker.detectForVideo(video, startTimeMs)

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

    let messageText = ''
    let withinTheSquare: boolean
    if (action.voice_only) {
      withinTheSquare = false
      message.hidden = true
      messageText = ''
      message.classList.remove('show')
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
      message.hidden = false
      messageText = 'User out of Camera'
      if (!this.outOfBoundTimer) {
        this.outOfBoundTimer = Date.now()
        console.log('out of bound timer started')
      }
      message.classList.add('show')
    } else if (
      right < rectXOuter &&
      left > rectXOuter + rectWidthOuter &&
      top < rectYOuter &&
      bottom > rectYOuter + rectHeightOuter
    ) {
      messageText = 'Please keep the face in the centre of the Green Rectangle.'
      message.hidden = false
      message.classList.add('show')
      withinTheSquare = false
      if (!this.outOfBoundTimer) {
        this.outOfBoundTimer = Date.now()
        console.log('out of bound timer started')
      }
    } else if (
      right < rectXOuter ||
      left > rectXOuter + rectWidthOuter ||
      top < rectYOuter ||
      bottom > rectYOuter + rectHeightOuter
    ) {
      messageText = 'Please keep the face within the Green Rectangle.'
      message.hidden = false
      message.classList.add('show')
      withinTheSquare = false
      if (!this.outOfBoundTimer) {
        this.outOfBoundTimer = Date.now()
        console.log('out of bound timer started')
      }
    } else if (
      !(right < rectXInner && left > rectXInner + rectWidthInner) ||
      !(top < rectYInner && bottom > rectYInner + rectHeightInner)
    ) {
      messageText = 'Closer'
      message.hidden = false
      message.classList.add('show')
      withinTheSquare = false
      if (!this.outOfBoundTimer) {
        this.outOfBoundTimer = Date.now()
        console.log('out of bound timer started')
      }
    } else {
      withinTheSquare = true
      message.hidden = true
      messageText = ''
      message.classList.remove('show')
      this.outOfBoundTimer = undefined
      if (!this.recorder) {
        this.startRecorder(action)
      }
    }
    message.textContent = messageText

    console.log('within the square: ', withinTheSquare)

    let out_bound_duration = this.getDuration() || 0
    let buffer_second = 1.5
    if (out_bound_duration >= buffer_second * 1000) {
      this.stopRecorder('cancel')
    }

    let target_duration = Math.ceil(selectedAction!.duration * 1.5)
    let duration = this.recorder?.getDuration() || 0
    countDown.innerHTML = String(target_duration - Math.floor(duration / 1000))

    if (duration >= target_duration * 1000) {
      this.stopCamera('complete')
      return
    } else if (actionCamera.recorder) {
      statusMessage.innerHTML = 'Recording...'
    } else {
      statusMessage.innerHTML = 'Not Recording'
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

    this.detectFaceTimer = requestAnimationFrame(() => this.detectFace(action))
  }

  async startRecorder(action: SelectedAction) {
    this.stopRecorder('cancel')
    if (!this.streamPromise) return
    let stream = await this.streamPromise
    this.recorder = new ActionRecorder(action, stream)
  }

  async stopRecorder(reason: 'cancel' | 'complete') {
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
  startTime = Date.now()

  constructor(
    public action: SelectedAction,
    private stream: MediaStream,
  ) {
    this.mediaRecorder = new MediaRecorder(this.stream, {
      mimeType: detectVideoMimeType(),
    })
    this.mediaRecorder.ondataavailable = event => {
      this.buffer.push(event.data)
      if (this.isCompleted) {
        this.save()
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

  private async save() {
    let blob = new Blob(this.buffer, { type: this.mediaRecorder.mimeType })
    saveFile(this.action, blob)
  }
}

async function saveFile(action: SelectedAction, blob: Blob) {
  statusMessage.textContent = 'Uploading record...'
  canvas.hidden = true
  message.hidden = true

  // e.g. "video/webm;codecs=vp8,opus"
  console.log('save video type:', blob.type)
  let ext = blob.type.split(';')[0].split('/')[1]
  let filename = 'record.' + ext
  let file = new File([blob], filename, {
    type: blob.type,
    lastModified: Date.now(),
  })

  console.log('file: ', file)

  let file_id: number
  for (;;) {
    try {
      statusMessage.textContent = 'Uploading file...'
      let uploadFilesResult = await uploadFiles('sample', [file])
      file_id = uploadFilesResult.files[0].id
      break
    } catch (error) {
      statusMessage.textContent =
        String(error) + ' (Will retry after 3 seconds)'
      await later(3000)
    }
  }

  for (;;) {
    try {
      statusMessage.textContent = 'Submitting sample...'
      await submitActionSample({
        body: {
          action_id: selectedAction?.id,
          file_id,
          sampler_code: samplerInput.value,
        },
      })
      break
    } catch (error) {
      statusMessage.textContent =
        String(error) + ' (Will retry after 3 seconds)'
      await later(3000)
    }
  }

  statusMessage.textContent = 'Uploaded video.'
  playAudio('upload-finished.mp3')
  cameraControl.disabled = false
  setUIState('stopped')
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

function querySelector<T extends HTMLElement>(
  selector: string,
  parent: ParentNode = document,
) {
  let element = parent.querySelector<T>(selector)
  if (!element) {
    throw new Error('failed to locate element, selector: ' + selector)
  }
  return element
}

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
  console.log('playAudio:', filename)
  audio.src = '/audios/' + filename
  audio.play()
}
