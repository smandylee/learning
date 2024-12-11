import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { getAuthUser } from '../auth/user.js'
import { Locale } from '../components/locale.js'
import { proxy, ActionPerform } from '../../../db/proxy.js'
import { count_action_perform, get_date_start_time } from './action-list.js'
import { toRouteUrl } from '../../url.js'
import { trainListUrl } from './train-list.js'
import { IonButton } from '../components/ion-button.js'
import { trainSpecificUrl } from './train-specific.js'
import { formatAttachUrl } from './format-attach.js'
import { find } from 'better-sqlite3-proxy'

type PerformWithTrainingFlag = ActionPerform & {
  is_training_score?: boolean
}

let style = Style(/* css */ `
.report-desc--card {
  color: black;
}
.diagnose-stats {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  justify-content: space-between;
}
.diagnose-score {
  flex: 1;
}
.train-button {
  margin-left: auto;
}
.remark-content {
  margin-top: 1rem;
  border-top: 1px solid var(--ion-color-light);
  padding-top: 1rem;
}
.remark-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem;
  background: var(--ion-color-light);
  border-radius: 4px;
  margin-top: 1rem;
}
`)

function DiagnoseList(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let patient_id = +(params.get('patient') || '')
  let user = getAuthUser(context)

  if (!patient_id && user) {
    patient_id = user.id!
  }

  if (!patient_id) return null

  let actions = proxy.action

  // 获取每个动作的最新诊断记录和训练记录
  let latest_performs = actions.map(action => {
    // 获取诊断记录
    let diagnose_performs = proxy.action_perform.filter(
      perform =>
        perform.action_id === action.id &&
        perform.patient_id === patient_id &&
        perform.is_diagnosis,
    )
    let last_diagnose = diagnose_performs.sort(
      (a, b) => b.submit_time - a.submit_time,
    )[0]

    // 如果没有诊断记录，获取训练记录
    if (!last_diagnose?.score) {
      let training_performs = proxy.action_perform.filter(
        perform =>
          perform.action_id === action.id &&
          perform.patient_id === patient_id &&
          perform.is_training,
      )
      let last_training = training_performs.sort(
        (a, b) => b.submit_time - a.submit_time,
      )[0]
      if (last_training?.score) {
        return {
          ...last_training,
          is_training_score: true,
        }
      }
    }
    return last_diagnose
  }) as PerformWithTrainingFlag[]

  let date_start_time = get_date_start_time()
  let perform_counts = count_action_perform.all({
    patient_id,
    is_training: 1,
    is_diagnosis: 0,
    date_start_time,
  })

  let report = find(proxy.diagnosis_report, { patient_id })
  let report_remark = report?.remark

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          {patient_id === user?.id ? (
            <IonBackButton
              href="/app/profile"
              backText={
                <Locale en="Profile" zh_hk="個人資料" zh_cn="个人资料" />
              }
            />
          ) : (
            <IonBackButton
              href={`/app/profile?id=${patient_id}`}
              backText={
                <Locale en="Patients" zh_hk="病人資料" zh_cn="病人资料" />
              }
            />
          )}
          <ion-title role="heading" aria-level="1">
            <Locale en="Diagnosis Records" zh_hk="診斷紀錄" zh_cn="诊断记录" />
          </ion-title>
        </ion-toolbar>
      </ion-header>

      <ion-content class="ion-padding" color="light">
        {report_remark ? (
          <ion-card class="report-desc--card">
            <ion-card-content>
              <div style="font-weight: bold">
                <Locale en="Remarks" zh_hk="備註" zh_cn="备注" />:
              </div>
              <p style="font-weight: bold; font-size: 1rem">{report_remark}</p>
            </ion-card-content>
          </ion-card>
        ) : (
          <p class="ion-text-center">
            <Locale en="No Remarks" zh_hk="無備註" zh_cn="无备注" />
          </p>
        )}

        {mapArray(actions, (action, index) => {
          let last_perform = latest_performs[index]
          let has_previous_score = last_perform?.score != null
          let is_training_score = last_perform?.is_training_score
          let today_count =
            perform_counts.find(row => row.action_id === action.id)
              ?.perform_count || 0

          // 获取诊断报告
          let report_action = proxy.diagnosis_report_action.find(ra => {
            if (!ra || !ra.diagnosis_report) return false
            return (
              ra.diagnosis_report.patient_id === patient_id &&
              ra.action_id === action.id
            )
          })

          return (
            <ion-card>
              <ion-card-header>
                <ion-card-title>
                  <Locale
                    en={action.name_en}
                    zh_hk={action.name_zh_hk}
                    zh_cn={action.name_zh_cn}
                  />
                </ion-card-title>
              </ion-card-header>

              <ion-card-content>
                <div class="diagnose-stats">
                  <div class="diagnose-score">
                    {has_previous_score ? (
                      <ion-badge
                        color={is_training_score ? 'warning' : 'success'}
                      >
                        {is_training_score ? (
                          <Locale
                            en="Last Training"
                            zh_hk="上次訓練"
                            zh_cn="上次训练"
                          />
                        ) : (
                          <Locale en="Score" zh_hk="分數" zh_cn="分数" />
                        )}
                        : {last_perform.score}
                      </ion-badge>
                    ) : (
                      <ion-badge color="medium">
                        <Locale
                          en="Not diagnosed"
                          zh_hk="未診斷"
                          zh_cn="未诊断"
                        />
                      </ion-badge>
                    )}
                    {today_count > 0 && (
                      <ion-badge color="primary" style="margin-left: 0.5rem">
                        <Locale en="Today" zh_hk="今天" zh_cn="今天" />:{' '}
                        {today_count}
                      </ion-badge>
                    )}
                  </div>
                  {/* <IonButton
                    class="train-button"
                    size="small"
                    url={
                      action.id
                        ? trainSpecificUrl({
                            action: action.id,
                            patient: patient_id,
                          })
                        : '#'
                    }
                    color="tertiary"
                  >
                    <ion-icon name="barbell-outline" slot="start"></ion-icon>
                    <Locale
                      en="Training Details"
                      zh_hk="訓練紀錄"
                      zh_cn="训练记录"
                    />
                  </IonButton> */}
                </div>

                <ion-accordion-group>
                  <ion-accordion>
                    <ion-item slot="header">
                      <ion-label>
                        <Locale en="Details" zh_hk="詳細" zh_cn="详细" />
                      </ion-label>
                    </ion-item>

                    <div slot="content" class="remark-content">
                      {report_action ? (
                        <div>
                          <ion-label>
                            <h4>
                              <Locale
                                en="Action Remark"
                                zh_hk="動作備註"
                                zh_cn="动作备注"
                              />
                            </h4>
                            {report_action.remark}
                          </ion-label>
                        </div>
                      ) : (
                        <div class="ion-text-center ion-padding">
                          <ion-label color="medium">
                            <Locale
                              en="No diagnosis report available"
                              zh_hk="暫無診斷報告"
                              zh_cn="暂无诊断报告"
                            />
                          </ion-label>
                        </div>
                      )}
                    </div>
                  </ion-accordion>
                </ion-accordion-group>
              </ion-card-content>
            </ion-card>
          )
        })}
      </ion-content>
    </>
  )
}

let routes = {
  '/diagnose-list': {
    title: title('Diagnosis Records'),
    description: 'List of diagnosis records',
    node: <DiagnoseList />,
  },
} satisfies Routes

export function diagnoseListUrl(query: { patient: number }) {
  return toRouteUrl(routes, '/diagnose-list', { query })
}

export default { routes }
