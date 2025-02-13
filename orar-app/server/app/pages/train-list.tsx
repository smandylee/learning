import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { Context, DynamicContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { getAuthUser } from '../auth/user.js'
import { Locale } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'
import { count_all_action_perform, get_date_start_time } from './action-list.js'
import { progressText } from '../format/progress.js'
import { toRouteUrl } from '../../url.js'
import { getTrainingTimes } from '../store/training.js'
import { IonButton } from '../components/ion-button.js'
import { trainSpecificUrl } from './train-specific.js'

let style = Style(/* css */ `
.train-card {
  margin: 1rem;
}
.train-stats {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  justify-content: space-between;
}
.train-progress {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex: 1;
}
`)

function TrainList(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let patient_id = +(params.get('patient') || '')
  let user = getAuthUser(context)

  // 如果没有指定病人ID，使用当前登录用户的ID
  if (!patient_id && user) {
    patient_id = user.id!
  }

  if (!patient_id) return null

  let date_start_time = get_date_start_time()
  let actions = proxy.action
  let perform_counts = count_all_action_perform.all({
    patient_id,
    is_training: 1,
    is_diagnosis: 0,
    date_start_time,
  })
  let user_id = user?.id

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          {patient_id === user_id ? (
            <IonBackButton
              href="/app/profile"
              backText={
                <Locale en="Profile" zh_hk="個人資料" zh_cn="个人资料" />
              }
            />
          ) : (
            <IonBackButton
              href={`/diagnose-list?patient=${patient_id}`}
              backText={
                <Locale en="Patients" zh_hk="病人資料" zh_cn="病人资料" />
              }
            />
          )}
          <ion-title role="heading" aria-level="1">
            <Locale en="Training Records" zh_hk="訓練紀錄" zh_cn="训练记录" />
          </ion-title>
        </ion-toolbar>
      </ion-header>

      <ion-content class="ion-padding">
        {mapArray(actions, action => {
          let perform_count =
            perform_counts.find(row => row.action_id === action.id)
              ?.perform_count || 0
          let train_times = getTrainingTimes({
            patient_id,
            action_id: action.id!,
          })

          return (
            <ion-card class="train-card">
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
                <div class="train-stats">
                  <div class="train-progress">
                    <ion-progress-bar
                      value={perform_count / train_times}
                      color={
                        perform_count >= train_times ? 'success' : 'primary'
                      }
                    />
                    <div>
                      {progressText({ perform_count, train_times }, context)}
                    </div>
                  </div>
                  <IonButton
                    size="small"
                    url={trainSpecificUrl({
                      action: action.id!,
                      patient: patient_id,
                    })}
                  >
                    <ion-icon name="bar-chart-outline" slot="start"></ion-icon>
                    <Locale en="Details" zh_hk="詳情" zh_cn="详情" />
                  </IonButton>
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
  '/train-list': {
    title: title('Training Records'),
    description: 'List of training exercises and progress',
    node: <TrainList />,
  },
} satisfies Routes

export function trainListUrl(patient: number) {
  return toRouteUrl(routes, '/train-list', { query: { patient } })
}

export default { routes }
