import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { getAuthRows } from '../auth/user.js'
import { Locale } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'
import { countAllActionPerform } from './action-list.js'
import { toRouteUrl } from '../../url.js'
import { filter, find } from 'better-sqlite3-proxy'
import { calcStandardScore, standardScoreThreshold } from '../format/action.js'
import { getDiagnosisScore } from '../store/action-perform.js'
import { canAccessServiceUser } from '../auth/access-control.js'
import { noAccessToServiceUserMessage } from '../components/wording.js'
import { profileUrl } from './app-profile.js'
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
  let service_user_id = +(params.get('service_user') || '')
  let auth = getAuthRows(context)

  if (!auth.clinician) {
    throw 'This page is only available for clinicians'
  }

  if (!service_user_id) {
    throw 'Missing service_user in query'
  }

  if (!canAccessServiceUser({ service_user_id }, context)) {
    return noAccessToServiceUserMessage
  }

  // 获取每个动作的最新评估记录和训练记录
  function getLastPerform(action_id: number) {
    // 获取评估记录
    let action_performs = filter(proxy.action_perform, {
      action_id,
      service_user_id,
      is_diagnosis: true,
    })
    let last_diagnose =
      action_performs.find(row => row.is_final) ||
      action_performs.sort((a, b) => b.submit_time - a.submit_time)[0]
    if (last_diagnose) return last_diagnose

    // 如果没有评估记录，获取训练记录
    action_performs = filter(proxy.action_perform, {
      action_id,
      service_user_id,
      is_training: true,
    })
    let last_training = action_performs.sort(
      (a, b) => b.submit_time - a.submit_time,
    )[0]
    if (last_training) return last_training
  }

  let actionPerforms = countAllActionPerform({
    service_user_id,
    type: 'training',
  })

  let report = find(proxy.diagnosis_report, { service_user_id })
  let report_remark = report?.remark

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          {service_user_id === auth.service_user?.id ? (
            <IonBackButton
              href="/app/profile"
              backText={
                <Locale en="Profile" zh_hk="個人資料" zh_cn="个人资料" />
              }
            />
          ) : (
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
          let diagnose_score = getDiagnosisScore({
            action_id,
            service_user_id,
          })

          // 获取评估报告
          let action_remark = find(proxy.diagnosis_report_action, {
            diagnosis_report_id: report?.id!,
            action_id,
          })?.remark

          let action = proxy.action[action_id]

          let standard_score =
            diagnose_score == null
              ? null
              : calcStandardScore({ score: diagnose_score, action })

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
                    {standard_score == null ? (
                      <ion-badge color="medium">
                        <Locale
                          en="Not assessed"
                          zh_hk="未評估"
                          zh_cn="未评估"
                        />
                      </ion-badge>
                    ) : (
                      <ion-badge
                        color={
                          +standard_score <= standardScoreThreshold
                            ? 'danger'
                            : 'success'
                        }
                      >
                        <Locale
                          en="Reference Score"
                          zh_hk="參考值"
                          zh_cn="参照值"
                        />
                        : {standard_score}
                      </ion-badge>
                    )}

                    {daily_perform_count > 0 && (
                      <ion-badge color="primary" style="margin-left: 0.5rem">
                        <Locale
                          en="Today trained times"
                          zh_hk="今天訓練次數"
                          zh_cn="今天训练次数"
                        />
                        : {daily_perform_count}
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
                {action_remark ? (
                  <ion-accordion-group>
                    <ion-accordion>
                      <ion-item slot="header">
                        <ion-label>
                          <Locale en="Details" zh_hk="詳細" zh_cn="详细" />
                        </ion-label>
                      </ion-item>

                      <div slot="content">
                        <div class="report-desc--title">
                          <Locale
                            en="Action Remarks"
                            zh_hk="動作備註"
                            zh_cn="动作备注"
                          />
                          :
                        </div>
                        <p class="report-desc--content">{action_remark}</p>
                      </div>
                    </ion-accordion>
                  </ion-accordion-group>
                ) : (
                  <p>
                    <Locale
                      en="No action remark"
                      zh_hk="無動作備註"
                      zh_cn="无动作备注"
                    />
                  </p>
                )}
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

export function diagnoseListUrl(query: { service_user: number }) {
  return toRouteUrl(routes, '/diagnose-list', { query })
}

export default { routes }
