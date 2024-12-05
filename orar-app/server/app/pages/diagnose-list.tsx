import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { Context } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { getAuthUser } from '../auth/user.js'
import { Locale } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'
import { count_action_perform, get_date_start_time } from './action-list.js'
import { toRouteUrl } from '../../url.js'

let style = Style(/* css */ `
.diagnose-card {
  margin: 1rem;
}
.diagnose-stats {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
`)

function DiagnoseList(attrs: {}, context: Context) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let patient_id = +(params.get('patient') || '')
  let user = getAuthUser(context)

  if (!patient_id && user) {
    patient_id = user.id!
  }

  if (!patient_id) return null

  let date_start_time = get_date_start_time()
  let actions = proxy.action

  // 获取每个动作的最新诊断记录
  let latest_performs = actions.map(action => {
    let performs = proxy.action_perform.filter(
      perform =>
        perform.action_id === action.id &&
        perform.patient_id === patient_id &&
        perform.is_diagnosis,
    )
    return performs.sort((a, b) => b.submit_time - a.submit_time)[0]
  })

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          <IonBackButton
            href={patient_id === user?.id ? '/' : '/patient-list'}
            backText={patient_id === user?.id ? 'Home' : 'Patients'}
          />
          <ion-title role="heading" aria-level="1">
            <Locale en="Diagnosis Records" zh_hk="診斷紀錄" zh_cn="诊断记录" />
          </ion-title>
        </ion-toolbar>
      </ion-header>

      <ion-content class="ion-padding">
        {mapArray(actions, (action, index) => {
          let last_perform = latest_performs[index]

          return (
            <ion-card class="diagnose-card">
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
                  {last_perform ? (
                    <ion-badge color="success">
                      <Locale en="Score" zh_hk="分數" zh_cn="分数" />:{' '}
                      {Math.round(last_perform.score * 100)}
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
                </div>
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

export function diagnoseListUrl(patient: number) {
  return toRouteUrl(routes, '/diagnose-list', { query: { patient } })
}

export default { routes }
