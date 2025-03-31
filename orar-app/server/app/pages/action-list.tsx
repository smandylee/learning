import { o } from '../jsx/jsx.js'
import { filter, find, notNull } from 'better-sqlite3-proxy'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext, getContextTimezone, WsContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { getAuthUser, getAuthUserRole } from '../auth/user.js'
import { Action, ActionPerform, proxy } from '../../../db/proxy.js'
import { BackToLink } from '../components/back-to-link.js'
import { db } from '../../../db/db.js'
import { DetectionType, detectionUrl } from './detection.js'
import { Locale } from '../components/locale.js'
import { toRouteUrl } from '../../url.js'
import {
  formatWeeklyProgress,
  formatDailyProgress,
} from '../format/progress.js'
import { TimezoneDate } from 'timezone-date.ts'
import { getTrainingPlan, saveTrainingPlan } from '../store/training.js'
import { IonButton } from '../components/ion-button.js'
import { Chart, ChartScript } from '../components/chart.js'
import { d2, number, object } from 'cast.ts'
import { average, max, min } from '@beenotung/tslib/array.js'
import { Script } from '../components/script.js'
import { EarlyTerminate, MessageException } from '../../exception.js'
import { formatActionDesc, formatActionName } from '../format/action.js'
import { formatDateTimeText } from '../components/datetime.js'
import { ActionChart } from '../components/action-chart.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { DAY } from '@beenotung/tslib/time.js'
import { ActionFormula } from '../../../client/action-analyser.js'
import {
  manageServiceUserListTitle,
  NotFoundServiceUserText,
  NotFoundText,
  serviceUserListTitle,
} from '../components/wording.js'

let style = Style(/* css */ `
#ActionList ion-badge {

}
.action--labels {
  display: inline-flex;
  gap: 0.25rem;
  padding-bottom: 0.25rem;
}
.score--table {
  width: 100%;
  border-collapse: collapse;
}
.score--table th, .score--table td {
  padding: 0.25rem;
  border: 1px solid #ccc;
  text-align: center;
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
[data-state="outlier"] .diagnose--record-score-container ion-badge {
  --ion-color-primary: var(--ion-color-warning);
  --ion-color-primary-contrast: var(--ion-color-warning-contrast);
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
[data-state="outlier"] [data-word-state="outlier"] {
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
[data-state="outlier"] .diagnose--record-select {
  background-color:var(--ion-color-warning);
  color: var(--ion-color-warning-contrast);
}

.daily-chart {
  height: 200px;
  margin: 1rem 0 5rem 0;
  margin-bottom: 0;
}

.daily-chart canvas {
  max-height: 100%;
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
    let patient_id = remarkInput.dataset.patientId
    let remark = remarkInput.value
    emit('/diagnosis-report/remark/save', {
      patient_id,
      remark,
    })
  }, 500)
}
function updateTrainingPlan(event) {
  let target = event.target
  let patient_id = target.closest('[data-patient-id]').dataset.patientId
  let action_id = target.closest('[data-action-id]').dataset.actionId
  let list = target.closest('ion-list')
  let days_per_week = list.querySelector('[name="days_per_week"]').value
  let times_per_day = list.querySelector('[name="times_per_day"]').value
  let url = target.closest('[data-url]').dataset.url
  emit(url, {
    patient_id,
    action_id,
    days_per_week,
    times_per_day,
  })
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
  let patient_id = +params.get('patient')!
  let type = params.get('type') as DetectionType
  let report =
    type === 'diagnose' ? find(proxy.diagnosis_report, { patient_id }) : null
  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          {role === 'clinician' ? (
            <IonBackButton
              href={`/app/profile?id=${patient_id}`}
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
        <Main title={title} params={params} patient_id={patient_id} />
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
                    data-patient-id={patient_id}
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
      patient_id: number
      is_diagnosis: number
      is_training: number
    },
    number
  >(
    /* sql */ `
select id
from action_perform
where action_id = :action_id
  and patient_id = :patient_id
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
    patient_id: number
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
  and patient_id = :patient_id
  and is_diagnosis = 1
order by submit_time desc
`)

// TODO weekly perform count should only include completed days?

// used to count daily and weekly progress
let count_all_action_perform = db.prepare<
  {
    patient_id: number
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
and patient_id = :patient_id
and submit_time >= :start_time
group by action.id
`)

// used to count daily and weekly progress
let count_action_perform = db.prepare<
  {
    patient_id: number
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
and patient_id = :patient_id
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
  patient_id: number
  type: DetectionType
  action_id: number
}): ActionPerformCounts {
  let { patient_id, type, action_id } = args

  let row = count_action_perform.get({
    patient_id,
    is_training: type === 'training' ? 1 : 0,
    is_diagnosis: type === 'diagnose' ? 1 : 0,
    start_time: get_week_start_time(),
    action_id,
  })

  return groupActionPerformByDay(row)
}

export function countAllActionPerform(args: {
  patient_id: number
  type: DetectionType
}): Array<ActionPerformCounts & { action_id: number }> {
  let { patient_id, type } = args

  let rows = count_all_action_perform.all({
    patient_id,
    is_training: type === 'training' ? 1 : 0,
    is_diagnosis: type === 'diagnose' ? 1 : 0,
    start_time: get_week_start_time(),
  })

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
  { patient_id: number },
  { action_id: number; score: number }
>(/* sql */ `
select
  t1.action_id
, t1.score
from action_perform t1
left join action_perform t2
  on (t1.action_id = t2.action_id
  and t1.patient_id = t2.patient_id
  and t1.is_training = t2.is_training
  and t1.submit_time < t2.submit_time)
where t2.id is null
  and t1.patient_id = :patient_id
  and t1.is_training = 1
`)

function map_action_type(action: Action) {
  if (action.is_speech) return 1
  if (action.is_tongue) return 2
  if (action.is_oral_motor) return 3
  return 4
}

function get_final_score_chart_data(
  query: {
    patient_id: number
    date_start_time: number
  },
  context: DynamicContext,
) {
  let { patient_id } = query

  let labels: string[] = []
  let scores: number[] = []

  // TODO get last week average score
  let rows = select_training_data
    .all({ patient_id })
    .map(row => {
      let action = proxy.action[row.action_id]
      let label = formatActionName(action, context)
      return {
        action_id: row.action_id,
        label,
        score: row.score,
        type: map_action_type(action),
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
    scores.push(row.score)
  }

  return {
    labels,
    datasets: [
      {
        label: Locale(
          { en: 'Latest Scores', zh_hk: '最新分數', zh_cn: '最新分数' },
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

function get_action_score_chart_data(query: {
  action_id: number
  patient_id: number
  date_start_time: number
}) {
  let labels: string[] = []
  let scores: number[] = []

  // Get today's attempts only
  let rows = filter(proxy.action_perform, {
    score: notNull,
    patient_id: query.patient_id,
    action_id: query.action_id,
    is_training: true,
  })
    .filter(row => row.submit_time >= query.date_start_time)
    .map(row => ({
      score: row.score!,
      submit_time: row.submit_time,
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
      scores.push(row.score)
    }

    return {
      labels,
      datasets: [
        {
          label: 'Score',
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
    patient_id: number
  },
  context: DynamicContext,
) {
  let { title, params, patient_id } = attrs
  let user = getAuthUser(context)
  let role = getAuthUserRole(context)
  let type = params.get('type') as DetectionType
  let patient = proxy.patient[patient_id]
  if (!patient) {
    return (
      <div>
        <p class="error">
          <NotFoundServiceUserText />
        </p>
        <BackToLink title={manageServiceUserListTitle} href="/patient-list" />
      </div>
    )
  }
  let actionPerforms = countAllActionPerform({
    patient_id,
    type,
  })
  return (
    <>
      <ion-card data-radar-chart={patient_id} class="ion-padding">
        <Locale en="Training Performance" zh_hk="訓練表現" zh_cn="训练表现" />
        {(() => {
          let chartData = get_final_score_chart_data(
            {
              patient_id,
              date_start_time: get_date_start_time(),
            },
            context,
          )
          if (!chartData) return null
          return (
            <>
              <Chart
                canvas_id={`patient_${patient_id}_radar_chart`}
                type="radar"
                data_labels={chartData.labels}
                datasets={chartData.datasets}
              />
            </>
          )
        })()}
      </ion-card>
      <ion-list data-patient-id={patient_id}>
        <ion-list-header>
          <Locale
            en={title + ' Actions'}
            zh_hk={title + '動作'}
            zh_cn={title + '动作'}
          />
        </ion-list-header>
        {ChartScript}
        {mapArray(
          actionPerforms,
          ({ action_id, daily_perform_count, times_performed }, index) => {
            let train_plan = getTrainingPlan({
              patient_id,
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
            let last_perform_id = select_last_perform.get({
              action_id,
              patient_id,
              is_diagnosis: type === 'diagnose' ? 1 : 0,
              is_training: type === 'training' ? 1 : 0,
            })
            let last_perform = last_perform_id
              ? proxy.action_perform[last_perform_id]
              : null

            function renderDiagnoseRecord() {
              let records = select_diagnose_record.all({
                action_id,
                patient_id,
              })
              let url = toRouteUrl(routes, '/action-perform/final', {
                params: {
                  id: records,
                },
              })
              let selected_record =
                records.find(record => record.is_final) ||
                records[records.length - 1]
              let state = getActionPerformState(
                selected_record
                  ? proxy.action_perform[selected_record.id]
                  : null,
              )
              return (
                /* 
                    - not performed
                    - performed: normal
                    - performed: abnormal
                    - performed: outlier
                  */
                <div data-state={state}>
                  <div class="diagnose--record-score-container">
                    <div>
                      <Locale en="Score" zh_hk="分數" zh_cn="分数" />: (
                      {action.min_score} - {action.max_score}){' '}
                    </div>
                    <ion-badge
                      color="primary"
                      fill="outline"
                      style={role === 'patient' ? 'font-size: 1.25rem' : ''}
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
                      <span data-word-state="outlier">
                        <Locale en="Outlier" zh_hk="異常值" zh_cn="异常值" />
                      </span>
                    </ion-badge>
                  </div>
                  <div>
                    <select
                      class="diagnose--record-select"
                      onchange={`emit("${url}", event.target.value)`}
                    >
                      {/* <option> - </option> */}
                      {mapArray(records, record => {
                        return (
                          <option
                            value={record.id}
                            selected={
                              record == selected_record ? '' : undefined
                            }
                          >
                            {record.score} -{' '}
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

            return (
              <>
                <ion-card data-action-id={action_id}>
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
                            style={
                              role === 'patient' ? 'font-size: 1.25rem' : ''
                            }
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
                            {action.is_tongue ? (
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
                          style={role === 'patient' ? 'font-size: 1.25rem' : ''}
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
                          style={role === 'patient' ? 'font-size: 1.25rem' : ''}
                        >
                          {dailyProgress?.text}
                        </ion-badge>
                      </div>
                    ) : null}
                    {role === 'clinician' ? (
                      <p class="action--desc">
                        {formatActionDesc(type, action, context)}
                      </p>
                    ) : null}
                    {role === 'clinician' ? (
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
                          let chartData = get_action_score_chart_data({
                            action_id,
                            patient_id,
                            date_start_time: get_date_start_time(),
                          })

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
                                    <td>{chartData.stats.max?.toFixed(2)}</td>
                                    <td>{chartData.stats.min?.toFixed(2)}</td>
                                    <td>{chartData.stats.avg?.toFixed(2)}</td>
                                  </tr>
                                </tbody>
                              </table>
                            </>
                          )
                        })()}
                      </div>
                    ) : null}
                    {type === 'diagnose' ? renderDiagnoseRecord() : null}
                    {type === 'training' &&
                    role === 'clinician' &&
                    last_perform ? (
                      <div class="action-chart">
                        <ActionChart
                          patient_id={patient_id}
                          action_id={action_id}
                          height={250}
                        />
                      </div>
                    ) : null}
                    {type === 'training' &&
                    role == 'clinician' &&
                    false ? null : (
                      <IonButton
                        expand="block"
                        class="ion-margin-top"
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
                          patient: patient_id,
                          action: action.id!,
                          type,
                        })}
                        shape="round"
                        style={role === 'patient' ? 'font-size: 1.25rem' : ''}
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

type ActionPerformState = 'not-performed' | 'normal' | 'abnormal' | 'outlier'
function getActionPerformState(
  record: ActionPerform | null,
): ActionPerformState {
  if (!record) {
    return 'not-performed'
  }
  let action = record.action!
  let score = record.score!
  let mid = (action.min_score! + action.max_score!) / 2
  // TODO change the score with the standard score
  if (score < action.min_score! || score > action.max_score!) {
    return 'outlier'
  }
  if (score < mid) {
    return 'abnormal'
  } else {
    return 'normal'
  }
}

function SaveDiagnosisReportRemark(attrs: {}, context: WsContext) {
  try {
    // TODO access control checking
    let { patient_id, remark } = context.args![0] as any
    let patient = proxy.patient[patient_id]
    if (!patient) {
      throw `Patient #${patient_id} not found.`
    }
    let report = find(proxy.diagnosis_report, { patient_id })
    if (report) {
      report.remark = remark
    } else {
      let id = proxy.diagnosis_report.push({
        patient_id,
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
  patient_id: number
  action_id: number
}>(/* sql */ `
update action_perform
set is_final = null
where id in (
  select id
  from action_perform
  where patient_id = :patient_id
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
      patient_id: record.patient_id,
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
  patient_id: number(),
  action_id: number(),
  days_per_week: number(),
  times_per_day: number(),
})

function SaveTrainingPlan(attrs: {}, context: WsContext) {
  let role = getAuthUserRole(context)
  if (role !== 'clinician') {
    throw 'Only clinicians can save training plan.'
  }
  let { patient_id, action_id, days_per_week, times_per_day } =
    saveTrainingPlanParser.parse(context.args![0])
  saveTrainingPlan({
    patient_id,
    action_id,
    days_per_week,
    times_per_day,
  })
  let { daily_perform_count, times_performed } = countActionPerform({
    action_id,
    patient_id,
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
} satisfies Routes

export function actionListUrl(query: { type: DetectionType; patient: number }) {
  return toRouteUrl(routes, '/action-list', { query })
}

export default { routes }
