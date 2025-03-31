import { o } from '../jsx/jsx.js'
import { proxy } from '../../../db/proxy.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  getContextFormBody,
  throwIfInAPI,
} from '../context.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { object, string } from 'cast.ts'
import { renderError } from '../components/error.js'
import { toRouteUrl } from '../../url.js'
import { Locale } from '../components/locale.js'
import { find } from 'better-sqlite3-proxy'

let style = Style(/* css */ `
#FormatAttach {

}
`)

function FormatAttach(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let patient_id = +(params.get('patient') || '')
  let action_id = +(params.get('action') || '')
  // console.log(patient_id, action_id)

  // 获取特定动作的评估报告动作记录
  let report_action = proxy.diagnosis_report_action.find(ra => {
    if (!ra || !ra.diagnosis_report) return false
    return (
      ra.diagnosis_report.patient_id === patient_id &&
      ra.action_id === action_id
    )
  })
  // console.log(report_action)
  // console.log(proxy.diagnosis_report_action)
  // console.log(proxy.diagnosis_report)
  // 获取动作信息
  let action = action_id ? proxy.action[action_id] : null
  let report = find(proxy.diagnosis_report, { patient_id })

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          <IonBackButton
            href={`/diagnose-list?patient=${patient_id}`}
            backText={
              <Locale
                en="Assessment Record"
                zh_hk="評估記錄"
                zh_cn="评估记录"
              />
            }
          />
          <ion-title role="heading" aria-level="1">
            {action ? (
              <Locale
                en={action.name_en}
                zh_hk={action.name_zh_hk}
                zh_cn={action.name_zh_cn}
              />
            ) : (
              <Locale en="Report" zh_hk="報告" zh_cn="报告" />
            )}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="FormatAttach" class="ion-padding">
        <ion-card>
          <ion-card-header>
            <ion-label class="ion-text-center">
              <h1>{report?.remark}</h1>
            </ion-label>
          </ion-card-header>
        </ion-card>
        <ion-card>
          <ion-card-content>
            {report_action ? (
              <div>
                <ion-label>
                  <h2>
                    <Locale en="Remark" zh_hk="備註" zh_cn="备注" />
                  </h2>
                  {report_action.remark}
                </ion-label>
              </div>
            ) : (
              <div class="ion-text-center ion-padding">
                <ion-label color="medium">
                  <Locale
                    en="No assessment report available"
                    zh_hk="暫無評估報告"
                    zh_cn="暂无评估报告"
                  />
                </ion-label>
              </div>
            )}
          </ion-card-content>
        </ion-card>
      </ion-content>
    </>
  )
}

let routes = {
  '/format-attach': {
    title: title('Format Attach'),
    description: 'Format Attach',
    node: <FormatAttach />,
  },
} satisfies Routes

export function formatAttachUrl(attrs: { action: number; patient: number }) {
  return toRouteUrl(routes, '/format-attach', { query: attrs })
}

export default { routes }
