import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  getContextFormBody,
  throwIfInAPI,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { object, string } from 'cast.ts'
import { Link, Redirect } from '../components/router.js'
import { renderError } from '../components/error.js'
import { getAuthUser } from '../auth/user.js'
import { filter } from 'better-sqlite3-proxy'
import DateTimeText from '../components/datetime.js'
import { Locale } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'

let pageTitle = 'Vital Sign History'
let addPageTitle = 'Add Vital Sign History'

let style = Style(/* css */ `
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

function Page(attrs: {}, context: Context) {
  // 获取URL参数中的patient_id
  let params: URLSearchParams
  if (context.type === 'express') {
    params = new URLSearchParams(context.routerMatch?.search)
  } else if (context.type === 'ws') {
    params = new URLSearchParams(context.routerMatch?.search)
  } else {
    params = new URLSearchParams()
  }

  let patient_id = +(params.get('patient_id') || 0)

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          <IonBackButton
            href={`/app/profile?id=${patient_id}`}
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

let items = [
  { title: 'Android', slug: 'md' },
  { title: 'iOS', slug: 'ios' },
]

function Main(attrs: {}, context: Context) {
  let user = getAuthUser(context)

  // 获取URL参数中的patient_id
  let params: URLSearchParams
  if (context.type === 'express') {
    params = new URLSearchParams(context.routerMatch?.search)
  } else if (context.type === 'ws') {
    params = new URLSearchParams(context.routerMatch?.search)
  } else {
    params = new URLSearchParams()
  }

  let patient_id = +(params.get('patient_id') || 0)

  // 获取patient信息
  let patient = patient_id ? proxy.patient[patient_id] : null

  // 如果没有patient_id或找不到patient，显示默认内容
  if (!patient_id || !patient) {
    return (
      <>
        <ion-list>
          {mapArray(items, item => (
            <ion-item>
              {item.title} ({item.slug})
            </ion-item>
          ))}
        </ion-list>
        {user ? (
          <Link href="/vital-sign-history/add" tagName="ion-button">
            {addPageTitle}
          </Link>
        ) : (
          <p>
            <Locale
              en="You can add vital sign history after"
              zh_hk="你可以在"
              zh_cn="你可以在"
            />{' '}
            <Link href="/register">
              <Locale en="register" zh_hk="註冊" zh_cn="注册" />
            </Link>
            <Locale
              en="."
              zh_hk="後添加身體指標記錄。"
              zh_cn="后添加身体指标记录。"
            />
          </p>
        )}
      </>
    )
  }

  // 获取指定patient_id的所有vital-signs记录
  let vitalSigns = filter(proxy.vital_signs, { patient_id }).sort(
    (a, b) => b.start_time - a.start_time,
  ) // 按开始时间降序排列，最新的记录在最前面

  return (
    <>
      <ion-list class="ion-padding">
        <ion-list-header>
          <Locale
            en={`Vital Sign History for ${patient.user?.nickname || patient.code}`}
            zh_hk={`${patient.user?.nickname || patient.code} 的身體指標紀錄`}
            zh_cn={`${patient.user?.nickname || patient.code} 的身体指标记录`}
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

let addPage = (
  <>
    {Style(/* css */ `
#AddVitalSignHistory .hint {
  margin-inline-start: 1rem;
  margin-block: 0.25rem;
}
`)}
    <ion-header>
      <ion-toolbar>
        <IonBackButton href="/vital-sign-history" backText={pageTitle} />
        <ion-title role="heading" aria-level="1">
          {addPageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="AddVitalSignHistory" class="ion-padding">
      <form
        method="POST"
        action="/vital-sign-history/add/submit"
        onsubmit="emitForm(event)"
      >
        <ion-list>
          <ion-item>
            <ion-input
              name="title"
              label="Title*:"
              label-placement="floating"
              required
              minlength="3"
              maxlength="50"
            />
          </ion-item>
          <p class="hint">(3-50 characters)</p>
          <ion-item>
            <ion-input
              name="slug"
              label="Slug*: (unique url)"
              label-placement="floating"
              required
              pattern="(\w|-|\.){1,32}"
            />
          </ion-item>
          <p class="hint">
            (1-32 characters of: <code>a-z A-Z 0-9 - _ .</code>)
          </p>
        </ion-list>
        <div style="margin-inline-start: 1rem">
          <ion-button type="submit">Submit</ion-button>
        </div>
        <p>
          Remark:
          <br />
          *: mandatory fields
        </p>
        <p id="add-message"></p>
      </form>
    </ion-content>
  </>
)

function AddPage(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  if (!user) return <Redirect href="/login" />
  return addPage
}

let submitParser = object({
  title: string({ minLength: 3, maxLength: 50 }),
  slug: string({ match: /^[\w-]{1,32}$/ }),
})

function Submit(attrs: {}, context: DynamicContext) {
  try {
    let user = getAuthUser(context)
    if (!user) throw 'You must be logged in to submit ' + pageTitle
    let body = getContextFormBody(context)
    let input = submitParser.parse(body)
    let id = items.push({
      title: input.title,
      slug: input.slug,
    })
    return <Redirect href={`/vital-sign-history/result?id=${id}`} />
  } catch (error) {
    throwIfInAPI(error, '#add-message', context)
    return (
      <Redirect
        href={
          '/vital-sign-history/result?' +
          new URLSearchParams({ error: String(error) })
        }
      />
    )
  }
}

function SubmitResult(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let error = params.get('error')
  let id = params.get('id')
  return (
    <>
      <ion-header>
        <ion-toolbar>
          <IonBackButton href="/vital-sign-history/add" backText="Form" />
          <ion-title role="heading" aria-level="1">
            Submitted {pageTitle}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddVitalSignHistory" class="ion-padding">
        {error ? (
          renderError(error, context)
        ) : (
          <>
            <p>Your submission is received (#{id}).</p>
            <Link href="/vital-sign-history" tagName="ion-button">
              Back to {pageTitle}
            </Link>
          </>
        )}
      </ion-content>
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
  '/vital-sign-history/add': {
    title: title(addPageTitle),
    description: 'Add new vital sign measurements',
    node: <AddPage />,
    streaming: false,
  },
  '/vital-sign-history/add/submit': {
    title: apiEndpointTitle,
    description: 'Submit new vital sign measurements',
    node: <Submit />,
    streaming: false,
  },
  '/vital-sign-history/result': {
    title: apiEndpointTitle,
    description: 'Result page for vital sign submission',
    node: <SubmitResult />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
