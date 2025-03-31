import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { getAuthUser } from '../auth/user.js'
import { Locale } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'
import { countAllActionPerform } from './action-list.js'
import {
  formatDailyProgress,
  formatWeeklyProgress,
} from '../format/progress.js'
import { toRouteUrl } from '../../url.js'
import { getTrainingPlan } from '../store/training.js'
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

  // 如果没有指定服務使用者ID，使用当前登录用户的ID
  if (!patient_id && user) {
    patient_id = user.id!
  }

  if (!patient_id) return null

  let user_id = user?.id
  let actionPerforms = countAllActionPerform({ patient_id, type: 'training' })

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
                <Locale
                  en="Service User Profile"
                  zh_hk="服務使用者資料"
                  zh_cn="服务使用者资料"
                />
              }
            />
          )}
          <ion-title role="heading" aria-level="1">
            <Locale en="Training Records" zh_hk="訓練紀錄" zh_cn="训练记录" />
          </ion-title>
        </ion-toolbar>
      </ion-header>

      <ion-content class="ion-padding">
        {mapArray(
          actionPerforms,
          ({ action_id, daily_perform_count, times_performed }) => {
            let train_plan = getTrainingPlan({
              patient_id,
              action_id,
            })

            if (!train_plan) return null

            let weeklyProgress = formatWeeklyProgress(
              {
                times_performed,
                times_per_day: train_plan.times_per_day,
                days_per_week: train_plan.days_per_week,
              },
              context,
            )

            let dailyProgress = formatDailyProgress(
              {
                daily_perform_count,
                times_per_day: train_plan.times_per_day,
              },
              context,
            )

            let action = proxy.action[action_id]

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
                    <Locale
                      en="Weekly Progress"
                      zh_hk="本週進度"
                      zh_cn="本周进度"
                    />
                    <div class="train-progress">
                      <ion-progress-bar
                        value={
                          weeklyProgress.weekly_perform_count /
                          train_plan.days_per_week
                        }
                        color={
                          weeklyProgress.weekly_completed
                            ? 'success'
                            : 'primary'
                        }
                      />
                      <div>{weeklyProgress.text}</div>
                    </div>
                    <Locale
                      en="Daily Progress"
                      zh_hk="今日進度"
                      zh_cn="今日进度"
                    />
                    <div class="train-progress">
                      <ion-progress-bar
                        value={daily_perform_count / train_plan.times_per_day}
                        color={
                          dailyProgress.daily_completed ? 'success' : 'primary'
                        }
                      />
                      <div>{dailyProgress.text}</div>
                    </div>
                    <IonButton
                      size="small"
                      url={trainSpecificUrl({
                        action: action.id!,
                        patient: patient_id,
                      })}
                    >
                      <ion-icon
                        name="bar-chart-outline"
                        slot="start"
                      ></ion-icon>
                      <Locale en="Details" zh_hk="詳情" zh_cn="详情" />
                    </IonButton>
                  </div>
                </ion-card-content>
              </ion-card>
            )
          },
        )}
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
