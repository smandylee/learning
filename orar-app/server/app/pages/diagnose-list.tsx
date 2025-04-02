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
import { countAllActionPerform, get_date_start_time } from './action-list.js'
import { toRouteUrl } from '../../url.js'
import { trainListUrl } from './train-list.js'
import { IonButton } from '../components/ion-button.js'
import { trainSpecificUrl } from './train-specific.js'
import { formatAttachUrl } from './format-attach.js'
import { filter, find } from 'better-sqlite3-proxy'
import { db } from '../../../db/db.js'
import { calcActionPerformStandardScore } from '../format/action.js'

let style = Style(/* css */ `
.report-desc--title {
  color: black;
  font-weight: bold;
}
.report-desc--content {
  color: black;
  font-weight: bold;
  font-size: 1rem !important;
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

  // 获取每个动作的最新评估记录和训练记录
  function getLastPerform(action_id: number) {
    // 获取评估记录
    let action_performs = filter(proxy.action_perform, {
      action_id,
      patient_id,
      is_diagnosis: true,
    })
    let last_diagnose =
      action_performs.find(row => row.is_final) ||
      action_performs.sort((a, b) => b.submit_time - a.submit_time)[0]
    if (last_diagnose) return last_diagnose

    // 如果没有评估记录，获取训练记录
    action_performs = filter(proxy.action_perform, {
      action_id,
      patient_id,
      is_training: true,
    })
    let last_training = action_performs.sort(
      (a, b) => b.submit_time - a.submit_time,
    )[0]
    if (last_training) return last_training
  }

  let actionPerforms = countAllActionPerform({ patient_id, type: 'training' })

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
                <Locale
                  en="Service User"
                  zh_hk="服務使用者"
                  zh_cn="服务使用者"
                />
              }
            />
          )}
          <ion-title role="heading" aria-level="1">
            <Locale en="Assessment Records" zh_hk="評估紀錄" zh_cn="评估记录" />
          </ion-title>
        </ion-toolbar>
      </ion-header>

      <ion-content class="ion-padding" color="light">
        {report_remark ? (
          <ion-card>
            <ion-card-content>
              <div class="report-desc--title">
                <Locale en="Report Remarks" zh_hk="報告備註" zh_cn="报告备注" />
                :
              </div>
              <p class="report-desc--content">{report_remark}</p>
            </ion-card-content>
          </ion-card>
        ) : (
          <p>
            <Locale
              en="No report remark"
              zh_hk="無報告備註"
              zh_cn="无报告备注"
            />
          </p>
        )}

        {mapArray(actionPerforms, actionPerform => {
          let { action_id, daily_perform_count, times_performed } =
            actionPerform
          let last_perform = getLastPerform(action_id)
          let is_training_score = last_perform?.is_training

          // 获取评估报告
          let action_remark = find(proxy.diagnosis_report_action, {
            diagnosis_report_id: report?.id!,
            action_id,
          })?.remark

          let action = proxy.action[action_id]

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
                    {last_perform ? (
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
                          <Locale
                            en="Reference Score"
                            zh_hk="參考值"
                            zh_cn="参照值"
                          />
                        )}
                        : {calcActionPerformStandardScore(last_perform)}
                      </ion-badge>
                    ) : (
                      <ion-badge color="medium">
                        <Locale
                          en="Not assessed"
                          zh_hk="未評估"
                          zh_cn="未评估"
                        />
                      </ion-badge>
                    )}
                    {daily_perform_count > 0 && (
                      <ion-badge color="primary" style="margin-left: 0.5rem">
                        <Locale en="Today" zh_hk="今天" zh_cn="今天" />:{' '}
                        {daily_perform_count}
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

                    <div slot="content">
                      {action_remark ? (
                        <>
                          <div class="report-desc--title">
                            <Locale
                              en="Action Remarks"
                              zh_hk="動作備註"
                              zh_cn="动作备注"
                            />
                            :
                          </div>
                          <p class="report-desc--content">{action_remark}</p>
                        </>
                      ) : (
                        <p>
                          <Locale
                            en="No action remark"
                            zh_hk="無動作備註"
                            zh_cn="无动作备注"
                          />
                        </p>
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
    title: title('Assessment Records'),
    description: 'List of assessment records',
    node: <DiagnoseList />,
  },
} satisfies Routes

export function diagnoseListUrl(query: { patient: number }) {
  return toRouteUrl(routes, '/diagnose-list', { query })
}

export default { routes }
