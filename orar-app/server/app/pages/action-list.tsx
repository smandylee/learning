import { o } from '../jsx/jsx.js'
import { filter, find, notNull } from 'better-sqlite3-proxy'
import { Routes } from '../routes.js'
import { apiEndpointTitle, config, title } from '../../config.js'
import Style from '../components/style.js'
import { Context, DynamicContext, WsContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { getAuthUserRole } from '../auth/user.js'
import { Action, ActionPerform, proxy } from '../../../db/proxy.js'
import { db } from '../../../db/db.js'
import { DetectionType, detectionUrl } from './detection.js'
import { Locale } from '../components/locale.js'
import { toRouteUrl } from '../../url.js'
import {
  formatWeeklyProgress,
  formatDailyProgress,
} from '../format/progress.js'
import { TimezoneDate } from 'timezone-date.ts'
import {
  autoSetTrainingPlan,
  getTrainingPlan,
  saveTrainingPlan,
  suggestTargetScore,
} from '../store/training.js'
import { IonButton } from '../components/ion-button.js'
import { Chart, ChartScript } from '../components/chart.js'
import { d2, number, object, string } from 'cast.ts'
import { average, max, min } from '@beenotung/tslib/array.js'
import { Script } from '../components/script.js'
import { EarlyTerminate, MessageException } from '../../exception.js'
import {
  calcActionPerformStandardScore,
  calcStandardScore,
  formatActionDesc,
  formatActionName,
  getActionScoreRange,
  isTongueAction,
} from '../format/action.js'
import { formatDateTimeText } from '../components/datetime.js'
import { ActionChart } from '../components/action-chart.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { DAY } from '@beenotung/tslib/time.js'
import { ActionFormula } from '../../../client/action-analyser.js'
import { ServiceUserNotFoundMessage } from '../components/wording.js'
import {
  getCurrentVitalSigns,
  updateVitalSignsEnd,
} from '../store/vital-signs.js'
import { getDiagnosisScore } from '../store/action-perform.js'
import { ServerMessage } from '../../../client/types.js'
import { profileUrl } from './app-profile.js'

let style = Style(/* css */ `
#ActionList ion-badge {

}
.action--labels {
  display: inline-flex;
  gap: 0.25rem;
  padding-bottom: 0.25rem;
}

.action--desc,
.training-chart--desc {
  margin-top: 0.5rem !important;
}

#ActionList ion-card-title {
  flex-wrap: wrap;
}

.diagnose--record-score-container {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-bottom: 0.25rem;
}

ion-accordion[value="edit-training-plan"] {
  border-radius: 0.5rem;
}

.edit-training-plan-form {
  margin: 0.5rem;
  outline: 0.5rem solid var(--ion-color-light);
  border-bottom-left-radius: 0.5rem;
  border-bottom-right-radius: 0.5rem;
}

[data-state="not-performed"] .diagnose--record-score-container ion-badge {
  --ion-color-primary: var(--ion-color-dark);
  --ion-color-primary-contrast: var(--ion-color-dark-contrast);
}
[data-state="normal"] .diagnose--record-score-container ion-badge {
  --ion-color-primary: var(--ion-color-success);
  --ion-color-primary-contrast: var(--ion-color-success-contrast);
}
[data-state="abnormal"] .diagnose--record-score-container ion-badge {
  --ion-color-primary: var(--ion-color-danger);
  --ion-color-primary-contrast: var(--ion-color-danger-contrast);
}

[data-word-state] {
  display: none;
}
[data-state="not-performed"] [data-word-state="not-performed"] {
  display: inline;
}
[data-state="normal"] [data-word-state="normal"] {
  display: inline;
}
[data-state="abnormal"] [data-word-state="abnormal"] {
  display: inline;
}

[data-state="not-performed"] .diagnose--record-select {
  background-color:var(--ion-color-dark);
  color: var(--ion-color-dark-contrast);
}
[data-state="normal"] .diagnose--record-select {
  background-color:var(--ion-color-success);
  color: var(--ion-color-success-contrast);
}
[data-state="abnormal"] .diagnose--record-select {
  background-color:var(--ion-color-danger);
  color: var(--ion-color-danger-contrast);
}

.daily-chart {
  height: 200px;
  margin: 1rem 0 5rem 0;
  margin-bottom: 0;
}

.daily-chart canvas {
  max-height: 100%;
}

.training-status-list .item-label {
  font-weight: bold;
  flex: 2;
}

.training-status-list .daily-status,
.training-status-list .weekly-status {
  display: flex;
  justify-content: center;
  align-items: center;
  flex: 1;
}

.training-status-list ion-icon {
  font-size: 1.5rem;
}

.training-status-list .completed {
  color: var(--ion-color-success);
}

.training-status-list .incomplete {
  color: var(--ion-color-danger);
}

.training-status-header {
  display: flex;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--ion-border-color);
  background: var(--ion-item-background);
}

.training-status-header div {
  flex: 1;
  text-align: center;
  font-weight: bold;
}

.training-status-header div:first-child {
  flex: 2;
  text-align: left;
}
`)

let script = Script(/* js */ `
function closeModal() {
  document.querySelector('ion-modal').dismiss()
}
var updateModalMessageTimer
function updateModalMessage() {
  if (updateModalMessageTimer) {
    clearTimeout(updateModalMessageTimer)
  }
  modalMessage.textContent = ''
  updateModalMessageTimer = setTimeout(() => {
    modalMessage.textContent = 'Saving remark ...'
    let service_user_id = remarkInput.dataset.serviceUserId
    let remark = remarkInput.value
    emit('/diagnosis-report/remark/save', {
      service_user_id,
      remark,
    })
  }, 500)
}
function updateTrainingPlan(event) {
  let target = event.target
  let service_user_id = target.closest('[data-service-user-id]').dataset.serviceUserId
  let action_id = target.closest('[data-action-id]').dataset.actionId
  let item = target.closest('ion-accordion')
  let days_per_week = item.querySelector('[name="days_per_week"]').value
  let times_per_day = item.querySelector('[name="times_per_day"]').value
  let target_score = item.querySelector('[name="target_score"]').value
  let url = target.closest('[data-url]').dataset.url
  emit(url, {
    service_user_id,
    action_id,
    days_per_week,
    times_per_day,
    target_score,
  })
}

// for training-status-list
function scrollToAction(action_id) {
  let card = document.querySelector('.action-list ion-card[data-action-id="' + action_id + '"]')
  if (card) {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

// 保存结束生命体征数据
function saveEndVitalSigns() {
  // 获取输入值
  const bloodOxygenInput = document.getElementById('end-blood-oxygen');
  const heartRateInput = document.getElementById('end-heart-rate');
  const bloodOxygen = bloodOxygenInput.value.trim();
  const heartRate = heartRateInput.value.trim();
  const serviceUserId = +document.getElementById('end-vital-signs-form').dataset.serviceUserId;
  const errorMessage = document.getElementById('end-vital-signs-error');
  
  // 重置错误消息
  errorMessage.textContent = '';
  errorMessage.style.display = 'none';
  
  // 验证输入 (只验证非空的输入)
  let isValid = true;
  let bloodOxygenValue = null;
  let heartRateValue = null;
  
  if (bloodOxygen !== '') {
    if (!/^\\d+(\\.\\d+)?$/.test(bloodOxygen) || parseFloat(bloodOxygen) < 1 || parseFloat(bloodOxygen) > 100) {
      isValid = false;
      bloodOxygenInput.classList.add('error-input');
    } else {
      bloodOxygenValue = parseFloat(bloodOxygen);
      bloodOxygenInput.classList.remove('error-input');
    }
  }
  
  if (heartRate !== '') {
    if (!/^\\d+(\\.\\d+)?$/.test(heartRate) || parseFloat(heartRate) < 30 || parseFloat(heartRate) > 220) {
      isValid = false;
      heartRateInput.classList.add('error-input');
    } else {
      heartRateValue = parseFloat(heartRate);
      heartRateInput.classList.remove('error-input');
    }
  }
  
  // 如果验证失败，显示错误消息
  if (!isValid) {
    errorMessage.textContent = '不符合规定：请输入有效的数值';
    errorMessage.style.display = 'block';
    return;
  }
  
  // 如果有数据输入，则在表单中显示成功提示，不关闭模态框
  const form = document.getElementById('end-vital-signs-form');
  const formContent = form.innerHTML;
  
  // 隐藏表单上的所有元素
  const formElements = form.querySelectorAll('*:not(#end-vital-signs-error)');
  formElements.forEach(el => {
    el.style.display = 'none';
  });
  
  // 显示成功消息
  const successMessageDiv = document.createElement('div');
  successMessageDiv.style.textAlign = 'center';
  successMessageDiv.style.padding = '30px 20px';
  successMessageDiv.style.background = '#f8fffa';
  successMessageDiv.style.borderRadius = '12px';
  successMessageDiv.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.05)';
  successMessageDiv.style.color = '#333';
  successMessageDiv.style.fontSize = '18px';
  successMessageDiv.style.maxWidth = '100%';
  successMessageDiv.style.margin = '20px auto';
  
  // 创建成功图标
  const iconElement = document.createElement('div');
  iconElement.innerHTML = '<ion-icon name="checkmark-circle" style="font-size: 60px; color: #4caf50;"></ion-icon>';
  iconElement.style.marginBottom = '20px';
  
  // 创建成功文本
  const titleElement = document.createElement('div');
  titleElement.textContent = '身體指標結束數據保存成功';
  titleElement.style.fontSize = '20px';
  titleElement.style.fontWeight = 'bold';
  titleElement.style.color = '#4caf50';
  titleElement.style.marginBottom = '10px';
  
  // 创建倒计时元素
  const countdownElement = document.createElement('div');
  countdownElement.style.width = '40px';
  countdownElement.style.height = '40px';
  countdownElement.style.lineHeight = '36px';
  countdownElement.style.borderRadius = '50%';
  countdownElement.style.border = '2px solid #4caf50';
  countdownElement.style.color = '#4caf50';
  countdownElement.style.fontSize = '18px';
  countdownElement.style.fontWeight = 'bold';
  countdownElement.style.margin = '0 auto 15px';
  countdownElement.textContent = '3';
  
  // 创建数据摘要容器
  const dataElement = document.createElement('div');
  dataElement.style.marginTop = '10px';
  dataElement.style.background = '#f0f9f1';
  dataElement.style.padding = '15px';
  dataElement.style.borderRadius = '8px';
  dataElement.style.fontSize = '14px';
  dataElement.style.fontWeight = '500';
  
  // 添加血氧数据
  if (bloodOxygenValue !== null) {
    const bloodOxygenElement = document.createElement('div');
    bloodOxygenElement.style.margin = '5px 0';
    bloodOxygenElement.style.display = 'flex';
    bloodOxygenElement.style.justifyContent = 'space-between';
    
    const label = document.createElement('span');
    label.textContent = "結束血氧:";
    label.style.color = '#666';
    
    const value = document.createElement('span');
    value.textContent = bloodOxygenValue.toFixed(1) + "%";
    value.style.fontWeight = 'bold';
    value.style.color = '#4caf50';
    
    bloodOxygenElement.appendChild(label);
    bloodOxygenElement.appendChild(value);
    dataElement.appendChild(bloodOxygenElement);
  }
  
  // 添加心率数据
  if (heartRateValue !== null) {
    const heartRateElement = document.createElement('div');
    heartRateElement.style.margin = '5px 0';
    heartRateElement.style.display = 'flex';
    heartRateElement.style.justifyContent = 'space-between';
    
    const label = document.createElement('span');
    label.textContent = "結束心率:";
    label.style.color = '#666';
    
    const value = document.createElement('span');
    value.textContent = heartRateValue.toFixed(0) + " 次/分";
    value.style.fontWeight = 'bold';
    value.style.color = '#4caf50';
    
    heartRateElement.appendChild(label);
    heartRateElement.appendChild(value);
    dataElement.appendChild(heartRateElement);
  }
  
  // 组装所有元素
  successMessageDiv.appendChild(iconElement);
  successMessageDiv.appendChild(titleElement);
  successMessageDiv.appendChild(countdownElement);
  
  // 只有在有数据时才添加数据摘要
  if (bloodOxygenValue !== null || heartRateValue !== null) {
    successMessageDiv.appendChild(dataElement);
  }
  
  form.appendChild(successMessageDiv);
  
  // 在后台静默发送数据
  setTimeout(() => {
    fetch('/api/update-vital-signs-end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_user_id: serviceUserId,
        blood_oxygen: bloodOxygenValue,
        heart_rate: heartRateValue
      })
    }).catch(err => console.error('Error saving end vital signs:', err));
  }, 0);
  
  // 实现倒计时动画
  let countdown = 3;
  const countdownInterval = setInterval(() => {
    countdown--;
    if (countdown <= 0) {
      clearInterval(countdownInterval);
      countdownElement.textContent = '0';
      
      // 倒计时结束后关闭模态框
      setTimeout(() => {
        const modal = document.getElementById('end-vital-signs-modal');
        if (modal) {
          modal.dismiss();
        }
        
        // 恢复表单原始内容，以便下次打开
        form.innerHTML = formContent;
        
        // 直接跳转到训练页面
        window.location.href = '/app/train' + (patientId ? "?patient=" + patientId : '');
      }, 200);
    } else {
      countdownElement.textContent = countdown.toString();
    }
  }, 1000);
}

// 跳过结束生命体征记录
function skipEndVitalSigns() {
  const modal = document.getElementById('end-vital-signs-modal');
  const serviceUserId = +document.getElementById('end-vital-signs-form').dataset.serviceUserId;
  
  // 在后台静默发送数据，表示用户跳过了输入
  setTimeout(() => {
    fetch('/api/update-vital-signs-end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_user_id: serviceUserId,
        blood_oxygen: null,
        heart_rate: null
      })
    }).catch(err => console.error('Error skipping end vital signs:', err));
  }, 0);
  
  if (modal) {
    modal.dismiss();
  }
  
  // 直接跳转到训练页面
  window.location.href = '/app/train' + (patientId ? '?patient=' + patientId : '');
}

function updateActionDifficulty(action_id, difficulty) {
  let card = document.querySelector('.action-list ion-card[data-action-id="' + action_id + '"]')
  card.dataset.difficulty = difficulty

  let buttons = card.querySelectorAll('.difficulty-buttons ion-button')
  for (let button of buttons) {
    if (button.dataset.difficulty === difficulty) {
      button.setAttribute('fill', 'solid')
    } else {
      button.setAttribute('fill', 'outline')
    }
  }

  let startButton = card.querySelector('.start-button')
  let href = startButton.href
  let [path, query] = href.split('?')
  let params = new URLSearchParams(query)
  params.set('difficulty', difficulty)
  href = path + '?' + params.toString()
  startButton.setAttribute('href', href)

  if (difficulty === 'easy') {
    startButton.setAttribute('color', 'primary')
  } else if (difficulty === 'medium') {
    startButton.setAttribute('color', 'warning')
  } else if (difficulty === 'hard') {
    startButton.setAttribute('color', 'danger')
  }
}
`)

let sweetAlertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})

function ActionListPage(
  attrs: { title: string; params: URLSearchParams },
  context: DynamicContext,
) {
  let role = getAuthUserRole(context)
  let { title, params } = attrs
  let service_user_id = +params.get('service_user')!
  let type = params.get('type') as DetectionType
  let report =
    type === 'diagnose'
      ? find(proxy.diagnosis_report, { service_user_id })
      : null
  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          {role === 'clinician' ? (
            <IonBackButton
              href={profileUrl({ service_user: service_user_id })}
              backText={
                <Locale
                  en="Service User"
                  zh_hk="服務使用者"
                  zh_cn="服务使用者"
                />
              }
            />
          ) : (
            <IonBackButton
              href={`/app/train`}
              backText={<Locale en="Progress" zh_hk="進度" zh_cn="进度" />}
            />
          )}
          <ion-title role="heading" aria-level="1">
            {title}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="ActionList" class="ion-padding">
        <Main title={title} params={params} service_user_id={service_user_id} />
        {type === 'diagnose' ? (
          <>
            <ion-fab slot="fixed" horizontal="end" vertical="bottom">
              <ion-fab-button
                color={report?.remark ? 'primary' : 'light'}
                id="open-modal"
              >
                <ion-icon name="create-outline"></ion-icon>
              </ion-fab-button>
            </ion-fab>
            <ion-modal trigger="open-modal">
              <ion-header>
                <ion-toolbar>
                  <ion-buttons slot="start">
                    <ion-button onclick="closeModal()" color="primary">
                      <Locale en="Close" zh_hk="關閉" zh_cn="关闭" />
                    </ion-button>
                  </ion-buttons>
                  <ion-title>
                    <Locale
                      en="Assessment Remark"
                      zh_hk="評估備註"
                      zh_cn="评估备注"
                    />
                  </ion-title>
                </ion-toolbar>
              </ion-header>
              <ion-content>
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
                    oninput="updateModalMessage()"
                    data-service-user-id={service_user_id}
                    id="remarkInput"
                    value={report?.remark}
                  ></ion-textarea>
                </ion-item>
                <p class="ion-margin" id="modalMessage">
                  <Locale
                    en="Edits will be saved automatically."
                    zh_hk="儲存備註 ..."
                    zh_cn="保存备注 ..."
                  />
                </p>
              </ion-content>
            </ion-modal>
          </>
        ) : null}
      </ion-content>
      {script}
      {sweetAlertPlugin.node}
    </>
  )
}

let select_last_perform = db
  .prepare<
    {
      action_id: number
      service_user_id: number
      is_diagnosis: number
      is_training: number
    },
    number
  >(
    /* sql */ `
select id
from action_perform
where action_id = :action_id
  and service_user_id = :service_user_id
  and is_diagnosis = :is_diagnosis
  and is_training = :is_training
order by submit_time desc
limit 1
`,
  )
  .pluck()

let select_diagnose_record = db.prepare<
  {
    action_id: number
    service_user_id: number
  },
  {
    id: number
    submit_time: number
    score: number
    is_final: number
  }
>(/* sql */ `
select
  id
, submit_time
, score
, is_final
from action_perform
where action_id = :action_id
  and service_user_id = :service_user_id
  and is_diagnosis = 1
order by submit_time desc
`)

// TODO weekly perform count should only include completed days?

// used to count daily and weekly progress
let count_all_action_perform = db.prepare<
  {
    service_user_id: number
    start_time: number
    is_training: number
    is_diagnosis: number
  },
  {
    action_id: number
    submit_time_json: string // e.g. [null] or [1738750639732, 1738750681645]
  }
>(/* sql */ `
select
  action.id as action_id
, json_group_array(submit_time) as submit_time_json
from action
left join action_perform
 on action_perform.action_id = action.id
and action_perform.is_training = :is_training
and action_perform.is_diagnosis = :is_diagnosis
and service_user_id = :service_user_id
and submit_time >= :start_time
group by action.id
order by action.id asc
`)

// used to count daily and weekly progress
let count_action_perform = db.prepare<
  {
    service_user_id: number
    start_time: number
    is_training: number
    is_diagnosis: number
    action_id: number
  },
  {
    submit_time_json: string // e.g. [null] or [1738750639732, 1738750681645]
  }
>(/* sql */ `
select
  json_group_array(submit_time) as submit_time_json
from action
left join action_perform
 on action_perform.action_id = action.id
and action_perform.is_training = :is_training
and action_perform.is_diagnosis = :is_diagnosis
and service_user_id = :service_user_id
and submit_time >= :start_time
where action.id = :action_id
`)

export type ActionPerformCounts = {
  // how many times performed today
  daily_perform_count: number
  // how many times performed each day in the week
  times_performed: number[]
}

export function groupActionPerformByDay(
  row: { submit_time_json: string } | undefined,
): ActionPerformCounts {
  let submit_times: number[] = JSON.parse(row?.submit_time_json || '[]')
  let date_start_time = get_date_start_time()

  let daily_perform_count = 0
  let times_performed: number[] = []

  for (let submit_time of submit_times) {
    // skip null records
    if (!submit_time) continue

    let date = new TimezoneDate(submit_time)
    date.timezone = +8
    let day_of_week = date.getDay()
    let count = times_performed[day_of_week] || 0
    times_performed[day_of_week] = count + 1

    if (submit_time >= date_start_time) {
      daily_perform_count++
    }
  }

  return {
    daily_perform_count,
    times_performed,
  }
}

export function countActionPerform(args: {
  service_user_id: number
  type: DetectionType
  action_id: number
}): ActionPerformCounts {
  let { service_user_id, type, action_id } = args

  let row = count_action_perform.get({
    service_user_id,
    is_training: type === 'training' ? 1 : 0,
    is_diagnosis: type === 'diagnose' ? 1 : 0,
    start_time: get_week_start_time(),
    action_id,
  })

  return groupActionPerformByDay(row)
}

// skip actions without active formula
export function filterActiveAction(row: { action_id: number }) {
  let action_name = proxy.action[row.action_id].name_en
  return Object.values(ActionFormula).some(
    formula =>
      formula.action_name == action_name && (formula as ActionFormula).active,
  )
}

export function countAllActionPerform(args: {
  service_user_id: number
  type: DetectionType
}): Array<ActionPerformCounts & { action_id: number }> {
  let { service_user_id, type } = args

  let rows = count_all_action_perform.all({
    service_user_id,
    is_training: type === 'training' ? 1 : 0,
    is_diagnosis: type === 'diagnose' ? 1 : 0,
    start_time: get_week_start_time(),
  })

  rows = rows.filter(row => filterActiveAction(row))

  return rows.map(row => {
    let counts = groupActionPerformByDay(row)
    return {
      action_id: row.action_id,
      ...counts,
    }
  })
}

export function get_date_start_time() {
  let date_start = new TimezoneDate()
  date_start.timezone = +8
  date_start.setHours(0, 0, 0, 0)
  return date_start.getTime()
}

// get the start time of the week (Monday)
export function get_week_start_time() {
  let date_start = new TimezoneDate()
  date_start.timezone = +8
  date_start.setHours(0, 0, 0, 0)
  while (date_start.getDay() != 1) {
    date_start.setTime(date_start.getTime() - DAY)
  }
  return date_start.getTime()
}

let select_training_data = db.prepare<
  { service_user_id: number },
  { action_id: number; score: number; id: number }
>(/* sql */ `
select
  t1.action_id
, t1.score
, t1.id
from action_perform t1
left join action_perform t2
  on (t1.action_id = t2.action_id
  and t1.service_user_id = t2.service_user_id
  and t1.is_training = t2.is_training
  and t1.submit_time < t2.submit_time)
where t2.id is null
  and t1.service_user_id = :service_user_id
  and t1.is_training = 1
`)

function map_action_type(action: Action) {
  if (action.is_speech) return 1
  if (isTongueAction(action)) return 2
  if (action.is_oral_motor) return 3
  return 4
}

function get_final_score_chart_data(
  query: {
    service_user_id: number
    date_start_time: number
  },
  context: DynamicContext,
) {
  let { service_user_id } = query

  let labels: string[] = []
  let scores: number[] = []

  // TODO get last week average score
  let rows = select_training_data
    .all({ service_user_id })
    .filter(row => filterActiveAction(row))
    .map(row => {
      let action = proxy.action[row.action_id]
      let label = formatActionName(action, context)
      return {
        action_id: row.action_id,
        label,
        score: row.score,
        type: map_action_type(action),
        action_perform: proxy.action_perform[row.id],
      }
    })
    // .filter(row => row.score !== 0)
    .sort((a, b) => {
      if (a.type != b.type) {
        return a.type - b.type
      }
      return a.action_id - b.action_id
    })

  for (let row of rows) {
    labels.push(row.label)
    scores.push(+calcActionPerformStandardScore(row.action_perform))
  }

  return {
    labels,
    datasets: [
      {
        label: Locale(
          {
            en: 'Latest Reference Score',
            zh_hk: '最新參考值',
            zh_cn: '最新参照值',
          },
          context,
        ),
        data: scores,
        borderWidth: 1,
      },
    ],
    stats: {
      max: max(scores),
      min: min(scores),
      avg: average(scores),
      count: scores.length,
    },
  }
}

function get_action_score_chart_data(
  query: {
    action_id: number
    service_user_id: number
    date_start_time: number
  },
  context: Context,
) {
  let labels: string[] = []
  let scores: number[] = []

  // Get today's attempts only
  let rows = filter(proxy.action_perform, {
    score: notNull,
    service_user_id: query.service_user_id,
    action_id: query.action_id,
    is_training: true,
  })
    .filter(row => row.submit_time >= query.date_start_time)
    .map(row => ({
      score: row.score!,
      submit_time: row.submit_time,
      action_perform: row,
    }))
    .sort((a, b) => a.submit_time - b.submit_time)

  // Only defined if it has performed at least once
  if (rows.length > 0) {
    for (let row of rows) {
      let date = new TimezoneDate(row.submit_time)
      date.timezone = +8
      let h = d2(date.getHours())
      let m = d2(date.getMinutes())
      let label = `${h}:${m}`
      labels.push(label)
      scores.push(+calcActionPerformStandardScore(row.action_perform))
    }

    return {
      labels,
      datasets: [
        {
          label: Locale(
            {
              en: 'Reference Score',
              zh_hk: '參考值',
              zh_cn: '参照值',
            },
            context,
          ),
          data: scores,
          borderWidth: 1,
        },
      ],
      stats: {
        max: max(scores),
        min: min(scores),
        avg: average(scores),
        count: scores.length,
      },
    }
  }

  return null
}

function Main(
  attrs: {
    title: string
    params: URLSearchParams
    service_user_id: number
  },
  context: DynamicContext,
) {
  let { title, params, service_user_id } = attrs
  let role = getAuthUserRole(context)
  let type = params.get('type') as DetectionType
  let mode = params.get('mode')
  let service_user = proxy.service_user[service_user_id]
  if (!service_user) {
    return <ServiceUserNotFoundMessage service_user_id={service_user_id} />
  }
  let actionPerforms = countAllActionPerform({
    service_user_id,
    type,
  })

  let enlargeStyle = role == 'clinician' ? undefined : 'font-size: 1.25rem'

  // 获取当次生命体征数据
  const currentVitalSigns =
    type === 'training'
      ? getCurrentVitalSigns({
          service_user_id,
        })
      : null

  return (
    <>
      {/* FIXME is the data-radar-chart really used? */}
      <ion-card data-radar-chart={service_user_id} class="ion-padding">
        <h4>
          <Locale en="Training Performance" zh_hk="訓練表現" zh_cn="训练表现" />
        </h4>
        {(() => {
          let chartData = get_final_score_chart_data(
            {
              service_user_id,
              date_start_time: get_date_start_time(),
            },
            context,
          )
          if (!chartData) return null
          if (chartData.stats.count == 0)
            return (
              <p style={enlargeStyle}>
                <Locale
                  en="No data yet, let's start training!"
                  zh_hk="暫時沒有數據，開始訓練吧！"
                  zh_cn="暫時沒有數據，開始訓練吧！"
                />
              </p>
            )
          return (
            <>
              <Chart
                canvas_id={`training_performance_radar_chart`}
                type="radar"
                data_labels={chartData.labels}
                datasets={chartData.datasets}
              />
            </>
          )
        })()}
      </ion-card>
      {/* 训练状态列表 */}
      {type === 'training' ? (
        <ion-list
          data-service-user-id={service_user_id}
          class="training-status-list"
        >
          <ion-list-header>
            <Locale en="Training Status" zh_hk="訓練狀態" zh_cn="训练状态" />
          </ion-list-header>

          <ion-card>
            <div class="training-status-header">
              <div style={enlargeStyle}>
                <Locale en="Exercise" zh_hk="練習" zh_cn="练习" />
              </div>
              <div style={enlargeStyle}>
                <Locale en="Today" zh_hk="今日" zh_cn="今日" />
              </div>
              <div style={enlargeStyle}>
                <Locale en="Weekly" zh_hk="本週" zh_cn="本周" />
              </div>
            </div>
            {(() => {
              return mapArray(
                actionPerforms,
                ({ action_id, daily_perform_count, times_performed }) => {
                  let train_plan = getTrainingPlan({
                    service_user_id,
                    action_id,
                  })

                  if (!train_plan) return null

                  let action = proxy.action[action_id]

                  let dailyProgress = formatDailyProgress(
                    {
                      daily_perform_count,
                      times_per_day: train_plan.times_per_day,
                    },
                    context,
                  )

                  let weeklyProgress = formatWeeklyProgress(
                    {
                      times_performed,
                      days_per_week: train_plan.days_per_week,
                      times_per_day: train_plan.times_per_day,
                    },
                    context,
                  )

                  return (
                    <ion-item onclick={`scrollToAction(${action.id})`}>
                      <div class="item-label" style={enlargeStyle}>
                        <Locale
                          en={action.name_en}
                          zh_hk={action.name_zh_hk}
                          zh_cn={action.name_zh_cn}
                        />
                      </div>
                      <div class="daily-status">
                        <ion-icon
                          size={enlargeStyle ? 'large' : undefined}
                          name={
                            dailyProgress.daily_completed
                              ? 'checkmark-circle'
                              : 'close-circle'
                          }
                          class={
                            dailyProgress.daily_completed
                              ? 'completed'
                              : 'incomplete'
                          }
                        ></ion-icon>
                      </div>
                      <div class="weekly-status">
                        <ion-icon
                          size={enlargeStyle ? 'large' : undefined}
                          name={
                            weeklyProgress.weekly_completed
                              ? 'checkmark-circle'
                              : 'close-circle'
                          }
                          class={
                            weeklyProgress.weekly_completed
                              ? 'completed'
                              : 'incomplete'
                          }
                        ></ion-icon>
                      </div>
                    </ion-item>
                  )
                },
              )
            })()}
          </ion-card>
        </ion-list>
      ) : null}
      {/* 显示生命体征数据 */}
      {!config.skip_vital_sign && type === 'training' ? (
        /* FIXME is the data-radar-chart really used? */
        <ion-card data-radar-chart={service_user_id} class="ion-padding">
          <div class="vital-signs-data">
            <h4 style="margin-top: 20px; color: #9b5cff; display: flex; align-items: center;">
              <Locale
                en="Current Vital Signs"
                zh_hk="本次身體指標"
                zh_cn="本次身体指标"
              />
              <ion-button
                id="end-vital-signs-button"
                size="small"
                fill="outline"
                color="primary"
                style="margin-left: 10px;"
                hidden={mode === 'view'}
              >
                <ion-icon name="add-circle-outline" slot="start"></ion-icon>
                <Locale en="End Records" zh_hk="結束記錄" zh_cn="结束记录" />
              </ion-button>

              {/* 结束生命体征数据输入模态框 */}
              <ion-modal
                id="end-vital-signs-modal"
                trigger="end-vital-signs-button"
              >
                <ion-header>
                  <ion-toolbar color="primary">
                    <ion-title>
                      <Locale
                        en="Record End Vital Signs"
                        zh_hk="記錄結束身體指標"
                        zh_cn="记录结束身体指标"
                      />
                    </ion-title>
                  </ion-toolbar>
                </ion-header>
                <ion-content class="ion-padding vital-signs-modal">
                  <form
                    id="end-vital-signs-form"
                    data-service-user-id={service_user_id}
                  >
                    <p>
                      <Locale
                        en="Please enter your end vital signs (optional)"
                        zh_hk="請輸入您結束時的身體指標（可選）"
                        zh_cn="请输入您结束时的身体指标（可选）"
                      />
                    </p>

                    <div
                      id="end-vital-signs-error"
                      class="vital-signs-error"
                    ></div>

                    <div class="input-group">
                      <label htmlFor="end-blood-oxygen">
                        <Locale
                          en="Blood Oxygen (%)"
                          zh_hk="血氧 (%)"
                          zh_cn="血氧 (%)"
                        />
                      </label>
                      <input
                        type="number"
                        id="end-blood-oxygen"
                        min="1"
                        max="100"
                        step="0.1"
                        placeholder="95.0"
                      />
                    </div>

                    <div class="input-group">
                      <label htmlFor="end-heart-rate">
                        <Locale
                          en="Heart Rate (bpm)"
                          zh_hk="心率 (次/分)"
                          zh_cn="心率 (次/分)"
                        />
                      </label>
                      <input
                        type="number"
                        id="end-heart-rate"
                        min="30"
                        max="220"
                        step="1"
                        placeholder="75"
                      />
                    </div>

                    <div class="buttons">
                      <ion-button onClick="skipEndVitalSigns()" fill="outline">
                        <Locale en="Skip" zh_hk="跳過" zh_cn="跳过" />
                      </ion-button>
                      <ion-button onClick="saveEndVitalSigns()" color="primary">
                        <Locale en="Continue" zh_hk="繼續" zh_cn="继续" />
                      </ion-button>
                    </div>
                  </form>
                </ion-content>
              </ion-modal>
            </h4>

            {/* start time display */}
            {currentVitalSigns?.start_time ? (
              <div style="margin: 5px 0; display: flex; align-items: center;">
                <span style="width: 100px;">
                  <Locale en="Start Time" zh_hk="開始時間" zh_cn="开始时间" />:
                </span>
                <span style="margin-left: 10px;">
                  <span style="font-weight: bold;">
                    {formatDateTimeText(
                      {
                        time: currentVitalSigns.start_time,
                        options: {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        },
                      },
                      context,
                    )}
                  </span>
                </span>
              </div>
            ) : null}

            {/* 血氧数据显示 */}
            <div style="margin: 5px 0; display: flex; align-items: center;">
              <span style="width: 100px;">
                <Locale en="Blood Oxygen" zh_hk="血氧" zh_cn="血氧" />:
              </span>
              {currentVitalSigns?.start_blood_oxygen ? (
                <>
                  <span style="margin-left: 10px;">
                    <span style="font-weight: bold;">
                      {currentVitalSigns.start_blood_oxygen.toFixed(1)}%
                    </span>
                  </span>

                  {/* 显示结束血氧数据 */}
                  {currentVitalSigns.end_blood_oxygen ? (
                    <span style="margin-left: 15px; display: flex; align-items: center;">
                      <ion-icon
                        name="arrow-forward-outline"
                        style="margin: 0 5px; color: #666;"
                      ></ion-icon>
                      <span style="font-weight: bold; color: #4caf50;">
                        {currentVitalSigns.end_blood_oxygen.toFixed(1)}%
                      </span>
                    </span>
                  ) : null}
                </>
              ) : (
                <span style="color: #666; margin-left: 10px;">
                  <Locale en="No records" zh_hk="沒有記錄" zh_cn="没有记录" />
                </span>
              )}
            </div>

            {/* 心率数据显示 */}
            <div style="margin: 5px 0; display: flex; align-items: center;">
              <span style="width: 100px;">
                <Locale en="Heart Rate" zh_hk="心率" zh_cn="心率" />:
              </span>
              {currentVitalSigns?.start_heart_rate ? (
                <>
                  <span style="margin-left: 10px;">
                    <span style="font-weight: bold;">
                      {currentVitalSigns.start_heart_rate.toFixed(0)}{' '}
                      <Locale en="bpm" zh_hk="次/分" zh_cn="次/分" />
                    </span>
                  </span>

                  {/* 显示结束心率数据 */}
                  {currentVitalSigns.end_heart_rate ? (
                    <span style="margin-left: 15px; display: flex; align-items: center;">
                      <ion-icon
                        name="arrow-forward-outline"
                        style="margin: 0 5px; color: #666;"
                      ></ion-icon>
                      <span style="font-weight: bold; color: #4caf50;">
                        {currentVitalSigns.end_heart_rate.toFixed(0)}{' '}
                        <Locale en="bpm" zh_hk="次/分" zh_cn="次/分" />
                      </span>
                    </span>
                  ) : null}
                </>
              ) : (
                <span style="color: #666; margin-left: 10px;">
                  <Locale en="No records" zh_hk="沒有記錄" zh_cn="没有记录" />
                </span>
              )}
            </div>
          </div>
        </ion-card>
      ) : null}
      <ion-list data-service-user-id={service_user_id} class="action-list">
        <ion-list-header>
          {type == 'diagnose' ? (
            <Locale en="Assessment Items" zh_hk="評估項目" zh_cn="评估项目" />
          ) : (
            <Locale en="Exercise Actions" zh_hk="練習動作" zh_cn="练习动作" />
          )}
        </ion-list-header>
        {ChartScript}
        {mapArray(
          actionPerforms,
          ({ action_id, daily_perform_count, times_performed }, index) => {
            let train_plan = getTrainingPlan({
              service_user_id,
              action_id,
            })
            if (type === 'training' && !train_plan) {
              /* skip actions that is not assigned with training plan */
              return null
            }
            let weeklyProgress = !train_plan
              ? null
              : formatWeeklyProgress(
                  {
                    times_performed,
                    days_per_week: train_plan.days_per_week,
                    times_per_day: train_plan.times_per_day,
                  },
                  context,
                )
            let dailyProgress = !train_plan
              ? null
              : formatDailyProgress(
                  {
                    daily_perform_count,
                    times_per_day: train_plan.times_per_day,
                  },
                  context,
                )
            let action = proxy.action[action_id]
            let difficulty = 'easy'
            let scoreBarRange = getActionScoreRange(action)
            let last_perform_id = select_last_perform.get({
              action_id,
              service_user_id,
              is_diagnosis: type === 'diagnose' ? 1 : 0,
              is_training: type === 'training' ? 1 : 0,
            })
            let last_perform = last_perform_id
              ? proxy.action_perform[last_perform_id]
              : null

            function renderDiagnoseRecord() {
              let records = select_diagnose_record.all({
                action_id,
                service_user_id,
              })
              let set_final_url = toRouteUrl(routes, '/action-perform/final')
              let selected_record =
                records.find(record => record.is_final) || records[0]
              let state = getActionPerformState(
                selected_record
                  ? proxy.action_perform[selected_record.id]
                  : null,
              )
              if (state == 'abnormal' && !train_plan) {
                train_plan = autoSetTrainingPlan({
                  action_id,
                  service_user_id,
                  diagnose_score: selected_record.score,
                })
              }
              return (
                /* 
                    - not performed
                    - performed: normal
                    - performed: abnormal
                  */
                <div data-state={state}>
                  <div class="diagnose--record-score-container">
                    <div>
                      <Locale
                        en="Reference Score"
                        zh_hk="參考值"
                        zh_cn="参照值"
                      />
                      :
                    </div>
                    <ion-badge
                      color="primary"
                      fill="outline"
                      style={enlargeStyle}
                    >
                      <span data-word-state="not-performed">
                        <Locale
                          en="Not performed"
                          zh_hk="未進行"
                          zh_cn="未进行"
                        />
                      </span>
                      <span data-word-state="normal">
                        <Locale en="Normal" zh_hk="正常" zh_cn="正常" />
                      </span>
                      <span data-word-state="abnormal">
                        <Locale en="Abnormal" zh_hk="異常" zh_cn="异常" />
                      </span>
                    </ion-badge>
                  </div>
                  <div>
                    <select
                      class="diagnose--record-select"
                      onchange={`emit("${set_final_url}", event.target.value)`}
                    >
                      {/* <option> - </option> */}
                      {mapArray(records, record => {
                        let action_perform = proxy.action_perform[record.id]
                        return (
                          <option
                            value={record.id}
                            selected={
                              record == selected_record ? '' : undefined
                            }
                          >
                            {calcActionPerformStandardScore(action_perform)} -{' '}
                            {formatDateTimeText(
                              {
                                time: record.submit_time,
                                options: {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit',
                                  hour12: true,
                                },
                              },
                              context,
                            )}
                          </option>
                        )
                      })}
                    </select>
                  </div>
                </div>
              )
            }

            // call this before return statement to auto set training plan before rendering it
            let diagnose_record_node =
              type === 'diagnose' ? renderDiagnoseRecord() : null

            let target_score = train_plan ? train_plan.target_score : null

            return (
              <>
                <ion-card
                  data-action-id={action_id}
                  data-difficulty={difficulty}
                >
                  <ion-card-header>
                    <ion-card-title class="d-flex">
                      <span
                        class="flex-grow"
                        style="flex-shrink: 0; max-width: 100%"
                      >
                        {type === 'diagnose' ? (
                          <Locale en="Item " zh_hk="項目" zh_cn="项目" />
                        ) : (
                          <Locale en="Exercise " zh_hk="練習" zh_cn="练习" />
                        )}
                        {index + 1}:{' '}
                        <Locale
                          en={action.name_en}
                          zh_hk={action.name_zh_hk}
                          zh_cn={action.name_zh_cn}
                        />
                      </span>
                      {(type === 'diagnose' || role === 'clinician') &&
                      !last_perform ? (
                        <div>
                          <ion-badge
                            color="dark"
                            fill="outline"
                            style={enlargeStyle}
                          >
                            <Locale
                              en="Not performed today"
                              zh_hk="今日未進行"
                              zh_cn="今天未进行"
                            />
                          </ion-badge>
                        </div>
                      ) : null}
                    </ion-card-title>
                  </ion-card-header>
                  <ion-card-content>
                    <div>
                      {role === 'clinician' ? (
                        <>
                          <div class="action--labels">
                            {action.is_oral_motor ? (
                              <ion-badge color="light">
                                <Locale
                                  en="Oral motor"
                                  zh_hk="口肌"
                                  zh_cn="口肌"
                                />
                              </ion-badge>
                            ) : null}
                            {isTongueAction(action) ? (
                              <ion-badge color="light">
                                <Locale en="Tongue" zh_hk="舌頭" zh_cn="舌头" />
                              </ion-badge>
                            ) : null}
                            {action.is_speech ? (
                              <ion-badge color="light">
                                <Locale en="Speech" zh_hk="說話" zh_cn="说话" />
                              </ion-badge>
                            ) : null}
                          </div>
                        </>
                      ) : null}
                    </div>
                    {type === 'training' ? (
                      <div>
                        <ion-badge
                          hidden={!weeklyProgress}
                          class="progress-text"
                          data-progress-type="weekly"
                          color={
                            weeklyProgress?.weekly_completed
                              ? 'success'
                              : 'light'
                          }
                          style={enlargeStyle}
                        >
                          {weeklyProgress?.text}
                        </ion-badge>
                        <ion-badge
                          hidden={!dailyProgress}
                          class="progress-text"
                          data-progress-type="daily"
                          color={
                            dailyProgress?.daily_completed ? 'success' : 'light'
                          }
                          style={enlargeStyle}
                        >
                          {dailyProgress?.text}
                        </ion-badge>
                      </div>
                    ) : null}
                    {role === 'clinician' ? (
                      <p class="action--desc">
                        {formatActionDesc({ type, action, context })}
                      </p>
                    ) : null}
                    {role === 'clinician' && type === 'diagnose' ? (
                      <>
                        <ion-accordion-group>
                          <ion-accordion value="edit-training-plan">
                            <ion-item slot="header" color="light">
                              <ion-label>
                                <Locale
                                  en="Adjust Training Plan"
                                  zh_hk="調整訓練計劃"
                                  zh_cn="调整训练计划"
                                />
                              </ion-label>
                            </ion-item>
                            <div slot="content" class="edit-training-plan-form">
                              <ion-list>
                                <ion-item class="ion-margin-bottom">
                                  <ion-input
                                    type="number"
                                    name="days_per_week"
                                    value={train_plan?.days_per_week}
                                    label={Locale(
                                      {
                                        en: 'Days per week',
                                        zh_hk: '每週訓練天數',
                                        zh_cn: '每周训练天数',
                                      },
                                      context,
                                    )}
                                    min="0"
                                    max="7"
                                  />
                                </ion-item>
                                <ion-item class="ion-margin-bottom">
                                  <ion-input
                                    type="number"
                                    name="times_per_day"
                                    value={train_plan?.times_per_day}
                                    label={Locale(
                                      {
                                        en: 'Times per day',
                                        zh_hk: '每日訓練次數',
                                        zh_cn: '每日训练次数',
                                      },
                                      context,
                                    )}
                                    min="0"
                                  />
                                </ion-item>
                                <ion-item class="ion-margin-bottom">
                                  <ion-input
                                    type="text"
                                    inputmode="numeric"
                                    name="target_score"
                                    value={
                                      target_score == null
                                        ? null
                                        : calcStandardScore({
                                            score: target_score,
                                            action,
                                          })
                                    }
                                    label={Locale(
                                      {
                                        en: 'Target score',
                                        zh_hk: '訓練目標值',
                                        zh_cn: '训练目标值',
                                      },
                                      context,
                                    )}
                                  />
                                </ion-item>
                                {/* TODO add training target score */}
                              </ion-list>
                              <div class="ion-padding-horizontal ion-padding-bottom">
                                <ion-button
                                  expand="block"
                                  color="primary"
                                  shape="round"
                                  data-url={toRouteUrl(
                                    routes,
                                    '/training-plan/save',
                                  )}
                                  onclick={`updateTrainingPlan(event)`}
                                >
                                  <Locale en="Save" zh_hk="保存" zh_cn="保存" />
                                </ion-button>
                              </div>
                            </div>
                          </ion-accordion>
                        </ion-accordion-group>
                      </>
                    ) : null}
                    {type === 'training' && daily_perform_count > 0 ? (
                      <div class="daily-chart">
                        {(() => {
                          let chartData = get_action_score_chart_data(
                            {
                              action_id,
                              service_user_id,
                              date_start_time: get_date_start_time(),
                            },
                            context,
                          )

                          if (!chartData) return null
                          return (
                            <>
                              <Chart
                                canvas_id={`action_${action_id}_daily_chart`}
                                type="line"
                                data_labels={chartData.labels}
                                datasets={chartData.datasets}
                              />
                              <table class="score--table">
                                <thead>
                                  <tr>
                                    <th>
                                      <Locale
                                        en="Count"
                                        zh_hk="次數"
                                        zh_cn="次数"
                                      />
                                    </th>
                                    <th>
                                      <Locale
                                        en="Max"
                                        zh_hk="最高"
                                        zh_cn="最高"
                                      />
                                    </th>
                                    <th>
                                      <Locale
                                        en="Min"
                                        zh_hk="最低"
                                        zh_cn="最低"
                                      />
                                    </th>
                                    <th>
                                      <Locale
                                        en="Avg"
                                        zh_hk="平均"
                                        zh_cn="平均"
                                      />
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr>
                                    <td
                                      style={
                                        !train_plan
                                          ? undefined
                                          : chartData.stats.count <
                                              train_plan.times_per_day
                                            ? 'color:red'
                                            : 'color:green'
                                      }
                                    >
                                      {chartData.stats.count}
                                    </td>
                                    <td>{chartData.stats.max?.toFixed(3)}</td>
                                    <td>{chartData.stats.min?.toFixed(3)}</td>
                                    <td>{chartData.stats.avg?.toFixed(3)}</td>
                                  </tr>
                                </tbody>
                              </table>
                            </>
                          )
                        })()}
                      </div>
                    ) : null}
                    {diagnose_record_node}
                    {type === 'training' &&
                    role === 'clinician' &&
                    last_perform ? (
                      <div class="action-chart">
                        <ActionChart
                          service_user_id={service_user_id}
                          action_id={action_id}
                          height={250}
                        />
                      </div>
                    ) : null}
                    {role == 'general_public' ? (
                      <>
                        <div style={enlargeStyle} class="ion-margin-top">
                          <Locale
                            en="Choose difficulty"
                            zh_hk="選擇難度"
                            zh_cn="选择难度"
                          />
                        </div>
                        <div class="ion-text-center difficulty-buttons">
                          <ion-button
                            data-difficulty="easy"
                            fill="outline"
                            onclick={`updateActionDifficulty(${action_id}, this.dataset.difficulty)`}
                          >
                            <Locale en="Easy" zh_hk="容易" zh_cn="容易" />
                          </ion-button>
                          <ion-button
                            data-difficulty="medium"
                            fill="outline"
                            onclick={`updateActionDifficulty(${action_id}, this.dataset.difficulty)`}
                          >
                            <Locale en="Medium" zh_hk="中等" zh_cn="中等" />
                          </ion-button>
                          <ion-button
                            data-difficulty="hard"
                            fill="outline"
                            onclick={`updateActionDifficulty(${action_id}, this.dataset.difficulty)`}
                          >
                            <Locale
                              en="Hard"
                              zh_hk="挑戰模式"
                              zh_cn="挑战模式"
                            />
                          </ion-button>
                        </div>
                        {Script(
                          `
                          setTimeout(()=>{
                            updateActionDifficulty(${action_id}, '${difficulty}')
                          })
                          `,
                        )}
                      </>
                    ) : null}
                    {type === 'training' &&
                    role == 'clinician' &&
                    false ? null : (
                      <IonButton
                        expand="block"
                        class="ion-margin-top start-button"
                        color={
                          /* FIXME show in gray color for demo, should be skipping it if not need to train */
                          type === 'training' && !train_plan
                            ? 'medium'
                            : type === 'training' &&
                                daily_perform_count >= train_plan!.times_per_day
                              ? 'success'
                              : 'primary'
                        }
                        url={detectionUrl({
                          service_user: service_user_id,
                          action: action.id!,
                          type,
                        })}
                        shape="round"
                        style={enlargeStyle}
                      >
                        <ion-icon name="play-outline" slot="start" />
                        {type === 'training' ? (
                          <Locale
                            en="Start Training"
                            zh_hk="開始練習"
                            zh_cn="开始训练"
                          />
                        ) : (
                          <Locale
                            en="Start Assessment"
                            zh_hk="開始評估"
                            zh_cn="开始评估"
                          />
                        )}
                      </IonButton>
                    )}
                  </ion-card-content>
                </ion-card>
              </>
            )
          },
        )}
      </ion-list>
    </>
  )
}

type ActionPerformState = 'not-performed' | 'normal' | 'abnormal'
function getActionPerformState(
  record: ActionPerform | null,
): ActionPerformState {
  if (!record) {
    return 'not-performed'
  }
  let standardScore = +calcActionPerformStandardScore(record)
  if (standardScore <= -1.5) {
    return 'abnormal'
  } else {
    return 'normal'
  }
}

function SaveDiagnosisReportRemark(attrs: {}, context: WsContext) {
  try {
    // TODO access control checking
    let { service_user_id, remark } = context.args![0] as any
    let service_user = proxy.service_user[service_user_id]
    if (!service_user) {
      throw `Service User #${service_user_id} not found.`
    }
    let report = find(proxy.diagnosis_report, { service_user_id })
    if (report) {
      report.remark = remark
    } else {
      let id = proxy.diagnosis_report.push({
        service_user_id,
        diagnosis_time: Date.now(),
        tongue_strength_score: null,
        tongue_rom_score: null,
        tongue_coordination_score: null,
        lips_strength_score: null,
        lips_rom_score: null,
        lips_coordination_score: null,
        jaw_strength_score: null,
        jaw_rom_score: null,
        jaw_coordination_score: null,
        remark,
      })
    }
    throw 'Saved remark.'
  } catch (error) {
    throw new MessageException(['update-text', '#modalMessage', String(error)])
  }
}

let clear_action_perform_final = db.prepare<{
  service_user_id: number
  action_id: number
}>(/* sql */ `
update action_perform
set is_final = null
where id in (
  select id
  from action_perform
  where service_user_id = :service_user_id
    and action_id = :action_id
    and is_diagnosis = 1
    and is_final is not null
)
`)

function MarkActionPerformAsFinal(attrs: {}, context: WsContext) {
  try {
    // TODO access control checking
    let id = context.args![0] as any
    let record = proxy.action_perform[id]
    if (!record) {
      throw `Action perform #${id} not found.`
    }
    clear_action_perform_final.run({
      service_user_id: record.service_user_id,
      action_id: record.action_id,
    })
    record.is_final = true
    throw new MessageException([
      'update-attrs',
      `[data-action-id="${record.action_id}"] [data-state]`,
      { 'data-state': getActionPerformState(record) },
    ])
  } catch (error) {
    if (error == EarlyTerminate || error instanceof MessageException) {
      throw error
    }
    throw new MessageException([
      'eval',
      `alert(${JSON.stringify(String(error))})`,
    ])
  }
}

let saveTrainingPlanParser = object({
  service_user_id: number(),
  action_id: number(),
  days_per_week: number(),
  times_per_day: number(),
  target_score: string(),
})

function SaveTrainingPlan(attrs: {}, context: WsContext) {
  let role = getAuthUserRole(context)
  if (role !== 'clinician') {
    throw 'Only clinicians can save training plan.'
  }
  let input = saveTrainingPlanParser.parse(context.args![0])
  let { service_user_id, action_id, days_per_week, times_per_day } = input

  let target_score = input.target_score == '' ? null : +input.target_score
  if (Number.isNaN(target_score)) {
    throw 'Invalid target score'
  }

  // auto suggest target score if not given
  let suggested_target_score = false
  if (target_score == null) {
    let diagnose_score = getDiagnosisScore({
      service_user_id,
      action_id,
    })
    if (diagnose_score == null) {
      throw new MessageException([
        'eval',
        `showAlert('Please either input target score or perform action assessment before setting training plan','warning')`,
      ])
    }
    target_score = suggestTargetScore({
      diagnose_score,
      action: proxy.action[action_id],
    })
    suggested_target_score = true
  }

  saveTrainingPlan({
    service_user_id,
    action_id,
    days_per_week,
    times_per_day,
    target_score,
  })
  let { daily_perform_count, times_performed } = countActionPerform({
    action_id,
    service_user_id,
    type: 'training',
  })
  let weeklyProgress = formatWeeklyProgress(
    {
      days_per_week,
      times_per_day,
      times_performed,
    },
    context,
  )
  let dailyProgress = formatDailyProgress(
    {
      daily_perform_count,
      times_per_day,
    },
    context,
  )
  throw new MessageException([
    'batch',
    [
      ['eval', `showToast('Saved','success', 'center-end')`],

      /* display suggested target score */
      ...((suggested_target_score
        ? [
            [
              'set-value',
              `[data-action-id="${action_id}"] [name="target_score"]`,
              calcStandardScore({
                score: target_score,
                action: proxy.action[action_id],
              }),
            ],
          ]
        : []) satisfies ServerMessage[]),

      /* update weekly progress */
      [
        'update-text',
        `[data-action-id="${action_id}"] .progress-text[data-progress-type="weekly"]`,
        weeklyProgress.text,
      ],
      [
        'update-props',
        `[data-action-id="${action_id}"] .progress-text[data-progress-type="weekly"]`,
        {
          color: weeklyProgress.weekly_completed ? 'success' : 'light',
          hidden: !days_per_week,
        },
      ],

      /* update daily progress */
      [
        'update-text',
        `[data-action-id="${action_id}"] .progress-text[data-progress-type="daily"]`,
        dailyProgress.text,
      ],
      [
        'update-props',
        `[data-action-id="${action_id}"] .progress-text[data-progress-type="daily"]`,
        {
          color: dailyProgress.daily_completed ? 'success' : 'light',
          hidden: !times_per_day,
        },
      ],
    ],
  ])
}

function UpdateVitalSignsEndApi(attrs: {}, context: DynamicContext) {
  // 获取请求数据
  let data

  if (context.type === 'express') {
    data = context.req.body || {}
  } else if (context.type === 'ws') {
    // WS环境中，数据直接在args中
    data = context.args?.[0] || {}
  } else {
    data = {}
  }

  const { service_user_id, blood_oxygen, heart_rate } = data

  // 更新结束生命体征数据
  updateVitalSignsEnd({
    service_user_id,
    blood_oxygen,
    heart_rate,
  })

  // 不返回任何内容
  return null
}

let routes = {
  '/action-list': {
    resolve(context) {
      let params = new URLSearchParams(context.routerMatch?.search)
      let type = params.get('type') as DetectionType
      let t =
        type === 'diagnose'
          ? Locale({ en: 'Assessment', zh_hk: '評估', zh_cn: '评估' }, context)
          : Locale({ en: 'Training', zh_hk: '訓練', zh_cn: '训练' }, context)
      return {
        title: title(t),
        description: 'show list of actions for assessment or training',
        node: <ActionListPage title={t} params={params} />,
      }
    },
  },
  '/diagnosis-report/remark/save': {
    title: apiEndpointTitle,
    description: 'save assessment report remark',
    node: <SaveDiagnosisReportRemark />,
  },
  '/action-perform/final': {
    title: apiEndpointTitle,
    description: 'mark an action performed as final for assessment report',
    node: <MarkActionPerformAsFinal />,
  },
  '/training-plan/save': {
    title: apiEndpointTitle,
    description: 'save training plan',
    node: <SaveTrainingPlan />,
  },
  '/api/update-vital-signs-end': {
    title: apiEndpointTitle,
    description: 'update end vital signs data',
    node: <UpdateVitalSignsEndApi />,
  },
} satisfies Routes

export function actionListUrl(query: {
  type: DetectionType
  service_user: number
  mode?: 'view'
}) {
  return toRouteUrl(routes, '/action-list', { query })
}

export default { routes }
