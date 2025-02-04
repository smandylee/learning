import { o } from '../jsx/jsx.js'
import { filter, find, notNull } from 'better-sqlite3-proxy'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext, getContextTimezone, WsContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { getAuthUser, getAuthUserRole } from '../auth/user.js'
import { ActionPerform, proxy } from '../../../db/proxy.js'
import { BackToLink } from '../components/back-to-link.js'
import { db } from '../../../db/db.js'
import { DetectionType, detectionUrl } from './detection.js'
import { Locale } from '../components/locale.js'
import { toRouteUrl } from '../../url.js'
import { progressText } from '../format/progress.js'
import { TimezoneDate } from 'timezone-date.ts'
import { getTrainingTimes } from '../store/training.js'
import { IonButton } from '../components/ion-button.js'
import { Chart, ChartScript } from '../components/chart.js'
import { d2 } from 'cast.ts'
import { average, max, min } from '@beenotung/tslib/array.js'
import { Script } from '../components/script.js'
import { EarlyTerminate, MessageException } from '../../exception.js'
import { formatActionDesc } from '../format/action.js'
import { formatDateTimeText } from '../components/datetime.js'
import { ActionChart } from '../components/action-chart.js'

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

#ActionList ion-card-title {
  flex-wrap: wrap;
}

.diagnose--record-score-container {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-bottom: 0.25rem;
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
`)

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
              backText={<Locale en="Patient" zh_hk="病人" zh_cn="病人" />}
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
                      en="Diagnosis Remark"
                      zh_hk="診斷備註"
                      zh_cn="诊断备注"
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
                    zh_hk="保存备注 ..."
                    zh_cn="保存备注 ..."
                  />
                </p>
              </ion-content>
            </ion-modal>
          </>
        ) : null}
      </ion-content>
      {script}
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

export let count_action_perform = db.prepare<
  {
    patient_id: number
    date_start_time: number
    is_training: number
    is_diagnosis: number
  },
  {
    action_id: number
    perform_count: number
  }
>(/* sql */ `
select
	action.id as action_id
, count(action_perform.id) as perform_count
from action
left join action_perform
 on action_perform.action_id = action.id
and action_perform.is_training = :is_training
and action_perform.is_diagnosis = :is_diagnosis
and patient_id = :patient_id
and submit_time >= :date_start_time
group by action.id
`)

export function get_date_start_time() {
  let date_start = new TimezoneDate()
  date_start.timezone = +8
  date_start.setHours(0, 0, 0, 0)
  return date_start.getTime()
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

  // Get training times required for this action
  let train_times = getTrainingTimes({
    patient_id: query.patient_id,
    action_id: query.action_id,
  })

  // Only show chart if all attempts are completed
  if (rows.length >= train_times) {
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
        max: max(scores)!,
        min: min(scores)!,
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
        <p class="error">Patient not found.</p>
        <BackToLink title="Patient List" href="/patient-list" />
      </div>
    )
  }
  let actions = count_action_perform.all({
    patient_id,
    date_start_time: get_date_start_time(),
    is_training: type === 'training' ? 1 : 0,
    is_diagnosis: type === 'diagnose' ? 1 : 0,
  })
  return (
    <>
      <ion-list>
        <ion-list-header>
          <Locale
            en={title + ' Actions'}
            zh_hk={title + '動作'}
            zh_cn={title + '动作'}
          />
        </ion-list-header>
        {ChartScript}
        {mapArray(actions, ({ action_id, perform_count }, index) => {
          let train_times = getTrainingTimes({
            patient_id,
            action_id,
          })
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
          // TODO calc standard-score

          function renderChart() {
            let labels: string[] = []
            let scores: number[][] = []
            let rows = filter(proxy.action_perform, {
              score: notNull,
              patient_id,
              action_id,
            })
              .map(row => ({
                score: row.score!,
                submit_time: row.submit_time,
              }))
              .sort((a, b) => a.submit_time - b.submit_time)
            for (let row of rows) {
              let date = new TimezoneDate(row.submit_time)
              date.timezone = +8
              // let y = date.getFullYear()
              let m = d2(date.getMonth() + 1)
              let d = d2(date.getDate())
              let label = `${m}-${d}`
              if (label === labels[labels.length - 1]) {
                // same day
                scores[scores.length - 1].push(row.score)
              } else {
                // new day
                labels.push(label)
                scores.push([row.score])
              }
            }
            if (labels.length === 1) {
              labels = []
              scores = []
              for (let row of rows) {
                let date = new TimezoneDate(row.submit_time)
                date.timezone = +8
                // let y = date.getFullYear()
                let m = d2(date.getMonth() + 1)
                let d = d2(date.getDate())
                let label = `${m}-${d}`
                labels.push(label)
                scores.push([row.score])
              }
            }
            let day_count = labels.length
            let perform_count = scores.map(scores => scores.length)
            let max_scores = scores.map(scores => max(scores)!)
            let min_scores = scores.map(scores => min(scores)!)
            let avg_scores = scores.map(scores => average(scores)!)
            return (
              <>
                <p>
                  <Locale
                    en={`Total ${day_count} days of training`}
                    zh_hk={`總共 ${day_count} 天訓練`}
                    zh_cn={`总共 ${day_count} 天训练`}
                  />
                </p>
                <Chart
                  canvas_id={`action_${action_id}_chart`}
                  type="bar"
                  data_labels={labels}
                  datasets={[
                    { label: 'max', data: max_scores },
                    { label: 'min', data: min_scores, hidden: true },
                    { label: 'avg', data: avg_scores, hidden: true },
                    { label: 'count', data: perform_count, hidden: true },
                  ]}
                />
                <details>
                  <summary>
                    <Locale en="Details" zh_hk="詳情" zh_cn="详情" />
                  </summary>
                  <table class="score--table">
                    <thead>
                      <tr>
                        <th>
                          <Locale en="Date" zh_hk="日期" zh_cn="日期" />
                        </th>
                        <th>#</th>
                        <th>
                          <Locale en="Max" zh_hk="最高" zh_cn="最高" />
                        </th>
                        <th>
                          <Locale en="Min" zh_hk="最低" zh_cn="最低" />
                        </th>
                        <th>
                          <Locale en="Avg" zh_hk="平均" zh_cn="平均" />
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {mapArray(labels, (label, index) => {
                        return (
                          <tr>
                            <td>{label}</td>
                            <td>{perform_count[index]}</td>
                            <td>{max_scores[index].toFixed(2)}</td>
                            <td>{min_scores[index].toFixed(2)}</td>
                            <td>{avg_scores[index].toFixed(2)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </details>
              </>
            )
          }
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
              selected_record ? proxy.action_perform[selected_record.id] : null,
            )
            return (
              /* 
                    - not performed
                    - performed: normal
                    - performed: abnormal
                    - performed: outlier
                  */
              <div data-state={state} data-action-id={action_id}>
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
                          selected={record == selected_record ? '' : undefined}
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
            <ion-card>
              <ion-card-header>
                <ion-card-title class="d-flex">
                  <span class="flex-grow" style="flex-shrink: 0">
                    <Locale en="Exercise " zh_hk="練習" zh_cn="练习" />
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
                        style={role === 'patient' ? 'font-size: 1.25rem' : ''}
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
                            <Locale en="Oral motor" zh_hk="口肌" zh_cn="口肌" />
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
                  <>
                    <div>
                      <ion-badge
                        color={
                          perform_count >= train_times ? 'success' : 'light'
                        }
                        style={role === 'patient' ? 'font-size: 1.25rem' : ''}
                      >
                        {progressText({ perform_count, train_times }, context)}
                      </ion-badge>
                    </div>
                    {perform_count >= train_times && (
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
                                    <td>{chartData.stats.count}</td>
                                    <td>{chartData.stats.max.toFixed(2)}</td>
                                    <td>{chartData.stats.min.toFixed(2)}</td>
                                    <td>{chartData.stats.avg.toFixed(2)}</td>
                                  </tr>
                                </tbody>
                              </table>
                            </>
                          )
                        })()}
                      </div>
                    )}
                  </>
                ) : null}
                {type === 'diagnose' ? renderDiagnoseRecord() : null}
                {role === 'clinician' ? (
                  <p>{formatActionDesc(type, action, context)}</p>
                ) : null}
                {type == 'training' && role === 'clinician' && last_perform ? (
                  <div>
                    <ActionChart
                      patient_id={patient_id}
                      action_id={action_id}
                    />
                  </div>
                ) : null}
                {type === 'training' && role == 'clinician' && false ? null : (
                  <IonButton
                    expand="block"
                    class="ion-margin-top"
                    color={
                      type === 'training' && perform_count >= train_times
                        ? 'success'
                        : 'primary'
                      // 'primary'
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
                        en="Start Diagnosis"
                        zh_hk="開始診斷"
                        zh_cn="开始诊断"
                      />
                    )}
                  </IonButton>
                )}
              </ion-card-content>
            </ion-card>
          )
        })}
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
      `[data-action-id="${record.action_id}"][data-state]`,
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

let routes = {
  '/action-list': {
    resolve(context) {
      let params = new URLSearchParams(context.routerMatch?.search)
      let type = params.get('type') as DetectionType
      let t =
        type === 'diagnose'
          ? Locale({ en: 'Diagnosis', zh_hk: '診斷', zh_cn: '诊断' }, context)
          : Locale({ en: 'Training', zh_hk: '訓練', zh_cn: '训练' }, context)
      return {
        title: title(t),
        description: 'show list of actions for diagnosis or training',
        node: <ActionListPage title={t} params={params} />,
      }
    },
  },
  '/diagnosis-report/remark/save': {
    title: apiEndpointTitle,
    description: 'save diagnosis report remark',
    node: <SaveDiagnosisReportRemark />,
  },
  '/action-perform/final': {
    title: apiEndpointTitle,
    description: 'mark an action performed as final for diagnosis report',
    node: <MarkActionPerformAsFinal />,
  },
} satisfies Routes

export function actionListUrl(query: { type: DetectionType; patient: number }) {
  return toRouteUrl(routes, '/action-list', { query })
}

export default { routes }
