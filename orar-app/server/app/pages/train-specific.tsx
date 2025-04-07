import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { Locale } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'
import { toRouteUrl } from '../../url.js'
import { diagnoseListUrl } from './diagnose-list.js'

let style = Style(/* css */ `
.train-detail-card {
  margin: 1rem;
}
.record-list {
  margin-top: 1rem;
}
.record-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 1rem;
}
.record-time {
  color: var(--ion-color-medium);
  flex: 1;
  text-align: left;
}
.record-score {
  text-align: right;
  min-width: 80px;
}
`)

function TrainSpecific(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let service_user_id = +(params.get('service_user') || '')
  let action_id = +(params.get('action') || '')

  if (!service_user_id || !action_id) return null

  let action = proxy.action[action_id]
  if (!action) return null

  // 获取该动作的所有训练记录
  let performs = proxy.action_perform.filter(
    perform =>
      perform.action_id === action_id &&
      perform.service_user_id === service_user_id &&
      perform.is_training,
  )

  // 按时间排序
  performs.sort((a, b) => b.submit_time - a.submit_time)

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          <IonBackButton
            href={diagnoseListUrl({ service_user: service_user_id })}
            backText={<Locale en="Training" zh_hk="訓練" zh_cn="训练" />}
          />
          <ion-title role="heading" aria-level="1">
            <Locale
              en={action.name_en}
              zh_hk={action.name_zh_hk}
              zh_cn={action.name_zh_cn}
            />
          </ion-title>
        </ion-toolbar>
      </ion-header>

      <ion-content class="ion-padding">
        <ion-card class="train-detail-card">
          <ion-card-header>
            <ion-card-title>
              <Locale en="Training Records" zh_hk="訓練紀錄" zh_cn="训练记录" />
            </ion-card-title>
          </ion-card-header>
          <ion-card-content>
            {performs.length === 0 ? (
              <div class="ion-text-center ion-padding">
                <Locale
                  en="No training records yet"
                  zh_hk="暫無訓練紀錄"
                  zh_cn="暂无训练记录"
                />
              </div>
            ) : (
              <ion-list class="record-list">
                {mapArray(performs, perform => {
                  let date = new Date(perform.submit_time)
                  let score = perform.score
                  return (
                    <ion-item class="record-item">
                      <div class="record-time">
                        {date.toLocaleString('zh-HK', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                      <div class="record-score">
                        <ion-badge
                          color={score! >= 0.8 ? 'success' : 'warning'}
                        >
                          {score || '-'}{' '}
                          <Locale en=" pts" zh_hk=" 分" zh_cn=" 分" />
                        </ion-badge>
                      </div>
                    </ion-item>
                  )
                })}
              </ion-list>
            )}
          </ion-card-content>
        </ion-card>
      </ion-content>
    </>
  )
}

let routes = {
  '/train-specific': {
    title: title('Training Details'),
    description: 'Training exercise details and history',
    node: <TrainSpecific />,
  },
} satisfies Routes

export function trainSpecificUrl(query: {
  action: number
  service_user: number
}) {
  return toRouteUrl(routes, '/train-specific', { query })
}

export default { routes }
