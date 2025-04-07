import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { Context, DynamicContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { Link } from '../components/router.js'
import { renderError } from '../components/error.js'
import { filter } from 'better-sqlite3-proxy'
import DateTimeText from '../components/datetime.js'
import { Locale } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'
import { toRouteUrl } from '../../url.js'
import { canAccessServiceUser } from '../auth/access-control.js'
import {
  noAccessToServiceUserMessage,
  ServiceUserNotFoundMessage,
} from '../components/wording.js'
import { profileUrl } from './app-profile.js'

let pageTitle = 'Vital Sign History'

let style = Style(/* css */ `, noAccessToServiceUserMessage
#VitalSignHistory {
  padding: 0;
}

#VitalSignHistory ion-list-header {
  font-size: 18px;
  font-weight: 600;
  color: var(--ion-color-primary);
}

#VitalSignHistory .hint {
  margin-inline-start: 1rem;
  margin-block: 0.25rem;
}

#VitalSignHistory .record-item {
  padding: 12px 0;
}

#VitalSignHistory .record-time {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  font-size: 14px;
}

#VitalSignHistory .record-time-label {
  font-size: 16px;
  font-weight: 500;
}

#VitalSignHistory .record-data {
  display: flex;
  align-items: center;
  margin-bottom: 4px;
}

#VitalSignHistory .record-label {
  min-width: 100px;
  color: var(--ion-color-medium);
}

#VitalSignHistory .record-value {
  display: flex;
  align-items: center;
}

#VitalSignHistory .value-start {
  font-weight: bold;
}

#VitalSignHistory .value-end {
  font-weight: bold;
  color: #000;
}

#VitalSignHistory .no-value {
  color: #999;
}

#VitalSignHistory .time-arrow {
  margin: 0 8px;
  color: #666;
}
`)

function Page(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let service_user_id = +params.get('service_user')! || null

  if (!service_user_id) {
    throw 'Missing service_user in query'
  }

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          <IonBackButton
            href={profileUrl({ service_user: service_user_id })}
            backText="Profile"
          />
          <ion-title role="heading" aria-level="1">
            <Locale en={pageTitle} zh_hk="身體指標記錄" zh_cn="身体指标记录" />
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="VitalSignHistory">
        <Main />
      </ion-content>
    </>
  )
}

function Main(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let service_user_id = +params.get('service_user')! || null

  if (!service_user_id) {
    throw 'Missing service_user in query'
  }

  if (!canAccessServiceUser({ service_user_id }, context)) {
    return noAccessToServiceUserMessage
  }

  let service_user = proxy.service_user[service_user_id]

  if (!service_user) {
    return <ServiceUserNotFoundMessage service_user_id={service_user_id} />
  }

  // 获取指定patient_id的所有vital-signs记录
  let vitalSigns = filter(proxy.vital_signs, { service_user_id }).sort(
    (a, b) => b.start_time - a.start_time,
  ) // 按开始时间降序排列，最新的记录在最前面

  let user = service_user.user!
  let name = user.nickname || service_user.code

  return (
    <>
      <ion-list class="ion-padding">
        <ion-list-header>
          <Locale
            en={`Vital Sign History for ${name}`}
            zh_hk={`${name} 的身體指標紀錄`}
            zh_cn={`${name} 的身体指标记录`}
          />
        </ion-list-header>

        <div style="padding: 8px 16px; font-size: 14px; color: #666;">
          (
          <Locale
            en={`Total ${vitalSigns.length} records`}
            zh_hk={`總共 ${vitalSigns.length} 條記錄`}
            zh_cn={`总共 ${vitalSigns.length} 条记录`}
          />
          )
        </div>

        {vitalSigns.length === 0 ? (
          <ion-item>
            <Locale
              en="No vital sign records."
              zh_hk="未有身體指標紀錄。"
              zh_cn="未有身体指标记录。"
            />
          </ion-item>
        ) : (
          mapArray(vitalSigns, record => (
            <ion-item class="record-item">
              <div style="width: 100%">
                {/* 记录时间 */}
                <div class="record-time">
                  <div>
                    <span class="record-time-label">
                      <Locale en="Start" zh_hk="開始" zh_cn="开始" />:
                    </span>{' '}
                    <DateTimeText time={record.start_time} />
                  </div>

                  {record.end_time > 0 ? (
                    <>
                      <ion-icon
                        name="arrow-forward"
                        class="time-arrow"
                      ></ion-icon>
                      <div>
                        <span class="record-time-label">
                          <Locale en="End" zh_hk="結束" zh_cn="结束" />:
                        </span>{' '}
                        <DateTimeText time={record.end_time} />
                      </div>
                    </>
                  ) : null}
                </div>

                {/* 血氧数据 */}
                <div class="record-data">
                  <div class="record-label">
                    <Locale en="Blood Oxygen" zh_hk="血氧" zh_cn="血氧" />
                  </div>
                  <div class="record-value">
                    {record.start_blood_oxygen !== null ? (
                      <span class="value-start">
                        {record.start_blood_oxygen.toFixed(1)}%
                      </span>
                    ) : (
                      <span class="no-value">
                        <Locale en="N/A" zh_hk="無" zh_cn="无" />
                      </span>
                    )}

                    {record.end_blood_oxygen !== null && record.end_time > 0 ? (
                      <>
                        <ion-icon
                          name="arrow-forward"
                          style="margin: 0 8px; color: #666;"
                        ></ion-icon>
                        <span class="value-end">
                          {record.end_blood_oxygen.toFixed(1)}%
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>

                {/* 心率数据 */}
                <div class="record-data">
                  <div class="record-label">
                    <Locale en="Heart Rate" zh_hk="心率" zh_cn="心率" />
                  </div>
                  <div class="record-value">
                    {record.start_heart_rate !== null ? (
                      <span class="value-start">
                        {Math.round(record.start_heart_rate)}{' '}
                        <small>
                          <Locale en="bpm" zh_hk="次/分" zh_cn="次/分" />
                        </small>
                      </span>
                    ) : (
                      <span class="no-value">
                        <Locale en="N/A" zh_hk="無" zh_cn="无" />
                      </span>
                    )}

                    {record.end_heart_rate !== null && record.end_time > 0 ? (
                      <>
                        <ion-icon
                          name="arrow-forward"
                          style="margin: 0 8px; color: #666;"
                        ></ion-icon>
                        <span class="value-end">
                          {Math.round(record.end_heart_rate)}{' '}
                          <small>
                            <Locale en="bpm" zh_hk="次/分" zh_cn="次/分" />
                          </small>
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            </ion-item>
          ))
        )}
      </ion-list>
    </>
  )
}

let routes = {
  '/vital-sign-history': {
    title: title(pageTitle),
    description:
      'View the history of vital signs including blood oxygen and heart rate',
    node: <Page />,
  },
} satisfies Routes

export function vitalSignHistoryUrl(query: { service_user: number }) {
  return toRouteUrl(routes, '/vital-sign-history', { query })
}

export default { routes }
