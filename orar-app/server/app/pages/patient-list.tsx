import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import { filter, notNull, upsert } from 'better-sqlite3-proxy'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  getContextFormBody,
  throwIfInAPI,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { email, object, string, values } from 'cast.ts'
import { Link, Redirect } from '../components/router.js'
import { Locale } from '../components/locale.js'
import { renderError } from '../components/error.js'
import { getAuthUser, getAuthUserRole } from '../auth/user.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { proxy } from '../../../db/proxy.js'
import { getUserNickname } from '../format/nickname.js'
import { profileUrl } from './app-profile.js'
import { db } from '../../../db/db.js'
import { IonButton } from '../components/ion-button.js'
import { toRouteUrl } from '../../url.js'
import { Script } from '../components/script.js'

let pageTitle = 'Patients'
let addPageTitle = 'Add Patient'

let style = Style(/* css */ `
#PatientList {

}
`)

let script = Script(/* js */ `
function downloadImportTemplate() {
  let samples = [
    {
      code: '001',
      nickname: 'John',
      gender: 'male',
      date_of_birth: '1960-01-13',
      age: ''
    },
    {
      code: '002',
      nickname: 'Jane',
      gender: 'female',
      date_of_birth: '',
      age: '65'
    }
  ]
  let keys = Object.keys(samples[0])
  let rows = [keys]
  for (let sample of samples) {
    let row = keys.map(key => sample[key])
    rows.push(row)
  }
  let text = rows.map(row => row.join(',')).join('\\n')
  let blob = new Blob([text], { type: 'text/csv' })
  let url = URL.createObjectURL(blob)
  let a = document.createElement('a')
  a.href = url
  a.download = 'patient_import_template.csv'
  a.click()
  URL.revokeObjectURL(url)
}

function importPatientData() {
  console.log('importPatientData')
}

function exportPatientData() {
  console.log('exportPatientData')
}
`)

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title role="heading" aria-level="1">
          {<Locale en="Patients" zh_hk="病人" zh_cn="病人" />}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="PatientList" class="ion-padding">
      <Main />
    </ion-content>
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('patients')}
    </ion-footer>
    {fitIonFooter}
    {script}
  </>
)

let items = [
  { title: 'Android', slug: 'md' },
  { title: 'iOS', slug: 'ios' },
]

function Main(attrs: {}, context: Context) {
  let user = getAuthUser(context)
  let role = getAuthUserRole(context)
  if (role !== 'clinician') {
    return (
      <p class="error">
        {
          <Locale
            en="This page is only available to clinicians"
            zh_hk="此頁面僅供臨床醫生使用"
            zh_cn="此页面仅供临床医生使用"
          />
        }
      </p>
    )
  }
  let clinician_id = user!.id!
  let patients = filter(proxy.patient, { clinician_id })
  return (
    <>
      <ion-list>
        {mapArray(patients, patient => {
          let user = patient.user!
          let gender = user.gender
          return (
            <ion-item
              href={profileUrl({ id: patient.id! })}
              onclick="emitHref(event)"
            >
              <div>
                <div>
                  {<Locale en="Patient" zh_hk="病人" zh_cn="病人" />} •{' '}
                  {patient.code}
                </div>
                <b>{getUserNickname(user, context)}</b> ({user.fullname})
              </div>
            </ion-item>
          )
        })}
      </ion-list>
      <IonButton url={toRouteUrl(routes, '/patient-list/add')}>
        <Locale en="Add Patient" zh_hk="添加病人" zh_cn="添加病人" />
      </IonButton>
      <h2>
        <Locale
          en="Import / Export Patient Data"
          zh_hk="导入/导出病人数据"
          zh_cn="导入/导出病人数据"
        />
      </h2>
      <ion-button onclick="downloadImportTemplate()">
        <Locale en="Download Template" zh_hk="下载模板" zh_cn="下载模板" />
      </ion-button>
      <ion-button onclick="importPatientData()">
        <Locale
          en="Import Patient Data"
          zh_hk="導入病人數據"
          zh_cn="导入病人数据"
        />
      </ion-button>
      <ion-button onclick="exportPatientData()">
        <Locale
          en="Export Patient Data"
          zh_hk="導出病人數據"
          zh_cn="导出病人数据"
        />
      </ion-button>
    </>
  )
}

// TODO: all patient fields are optional, except a unique id from clinician organization. details refer to tasks.ts
function AddPageContent(attrs: {}, context: Context) {
  return (
    <>
      {Style(/* css */ `
#AddPatientList .hint {
  margin-inline-start: 1rem;
  margin-block: 0.25rem;
}
`)}
      <ion-header>
        <ion-toolbar>
          <IonBackButton href="/patient-list" backText={pageTitle} />
          <ion-title role="heading" aria-level="1">
            {<Locale en="Add Patient" zh_hk="添加病人" zh_cn="添加病人" />}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddPatientList" class="ion-padding">
        <form
          method="POST"
          action="/patient-list/add/submit"
          onsubmit="emitForm(event)"
        >
          <ion-list>
            <ion-item>
              <ion-input
                name="nickname"
                label={Locale(
                  {
                    en: 'Nickname*:',
                    zh_hk: '暱稱*:',
                    zh_cn: '昵称*:',
                  },
                  context,
                )}
                label-placement="floating"
                required
              />
            </ion-item>
            <ion-item>
              <ion-select
                name="gender"
                label={Locale(
                  {
                    en: 'Gender:',
                    zh_hk: '性別:',
                    zh_cn: '性别:',
                  },
                  context,
                )}
                label-placement="floating"
                required
              >
                <ion-select-option value="">
                  <Locale en="Not Specified" zh_hk="不提供" zh_cn="不提供" />
                </ion-select-option>
                <ion-select-option value="male">
                  <Locale en="Male" zh_hk="男" zh_cn="男" />
                </ion-select-option>
                <ion-select-option value="female">
                  <Locale en="Female" zh_hk="女" zh_cn="女" />
                </ion-select-option>
                <ion-select-option value="non-binary">
                  <Locale en="Non-binary" zh_hk="非二元" zh_cn="非二元" />
                </ion-select-option>
              </ion-select>
            </ion-item>
            {/* TODO take reference on the register.tsx to apply same validation */}
            <ion-item>
              <ion-input
                name="username"
                label={Locale(
                  {
                    en: 'Username*:',
                    zh_hk: '使用者名稱*:',
                    zh_cn: '用户名*:',
                  },
                  context,
                )}
                label-placement="floating"
                required
                pattern="[a-z0-9_]{1,32}"
                oninput="this.value = this.value.toLowerCase()"
                minlength="1"
                maxlength="32"
              />
            </ion-item>
            <p class="hint">
              {
                <Locale
                  en="(1-32 characters, only english letters, digits and underscore)"
                  zh_hk="(1-32個字符, 只可用英文大小寫字母, 數字和底線)"
                  zh_cn="(1-32个字符, 只可用英文大小写字母, 数字和下划线)"
                />
              }
            </p>
            <ion-item>
              <ion-input
                name="fullname"
                label={Locale(
                  {
                    en: 'Fullname*:',
                    zh_hk: '全名*:',
                    zh_cn: '全名*:',
                  },
                  context,
                )}
                label-placement="floating"
                required
              />
            </ion-item>
            <ion-item>
              <ion-input
                name="email"
                type="email"
                label={Locale(
                  {
                    en: 'Email*:',
                    zh_hk: '電子郵件*:',
                    zh_cn: '电子邮件*:',
                  },
                  context,
                )}
                label-placement="floating"
                required
                pattern="[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"
              />
            </ion-item>
            <ion-item>
              <ion-input
                name="tel"
                label={Locale(
                  {
                    en: 'Tel*:',
                    zh_hk: '電話*:',
                    zh_cn: '电话*:',
                  },
                  context,
                )}
                label-placement="floating"
              />
            </ion-item>
            <ion-item>
              <ion-input
                name="password"
                label={Locale(
                  {
                    en: 'Password:',
                    zh_hk: '密碼:',
                    zh_cn: '密码:',
                  },
                  context,
                )}
                label-placement="floating"
              />
            </ion-item>
          </ion-list>
          <div style="margin-inline-start: 1rem">
            <ion-button type="submit">
              {<Locale en="Submit" zh_hk="提交" zh_cn="提交" />}
            </ion-button>
          </div>
          <p>
            {<Locale en="Remark" zh_hk="備註" zh_cn="备注" />}
            <br />
            {
              <Locale
                en="* Required field"
                zh_hk="*: 必填欄位"
                zh_cn="*: 必填栏位"
              />
            }
          </p>
          <p id="add-message"></p>
        </form>
      </ion-content>
    </>
  )
}

function AddPage(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  if (!user) return <Redirect href="/login" />
  return <AddPageContent />
}

let submitParser = object({
  gender: values([
    '' as const,
    'male' as const,
    'female' as const,
    'non-binary' as const,
  ]),
  username: string({ minLength: 3, maxLength: 50 }),
  fullname: string(),
  nickname: string(),
  email: email(),
  tel: string(),
})

function Submit(attrs: {}, context: DynamicContext) {
  try {
    let user = getAuthUser(context)
    if (!user) throw 'You must be logged in to submit ' + pageTitle
    let role = getAuthUserRole(context)
    if (role !== 'clinician')
      throw 'You must be a clinician to submit ' + pageTitle
    let clinician_id = user!.id!
    let body = getContextFormBody(context)
    let input = submitParser.parse(body)

    let patient_id = proxy.user.push({
      username: input.username,
      email: input.email,
      tel: input.tel,
      password_hash: null,
      avatar: null,
      is_admin: false,
      nickname: input.nickname,
      fullname: input.fullname,
      gender: input.gender || null,
      is_muted: null,
    })
    /* TODO handle date of birth input by clinician */
    proxy.patient[patient_id] = {
      code: genNextPatientCode(), // TODO input by clinician
      birthday_year: null,
      birthday_month: null,
      birthday_day: null,
      clinician_id,
      address_id: null,
    }
    /* TODO highlight the patient in list */
    return <Redirect href={`/patient-list/result?id=${patient_id}`} />
  } catch (error) {
    throwIfInAPI(error, '#add-message', context)
    return (
      <Redirect
        href={
          '/patient-list/result?' +
          new URLSearchParams({ error: String(error) })
        }
      />
    )
  }
}

// TODO replace the code based auth with email/sms auth.
let select_max_code = db
  .prepare<void[], number>(
    /* add zero to cast the result as number */
    /* sql */ `
select max(code) + 0 from patient
`,
  )
  .pluck()
function genNextPatientCode(): string {
  let code = select_max_code.get() || 0
  return (code + 1).toString().padStart(3, '0')
}

function SubmitResult(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let error = params.get('error')
  let id = params.get('id')
  return (
    <>
      <ion-header>
        <ion-toolbar>
          <IonBackButton href="/patient-list/add" backText="Form" />
          <ion-title role="heading" aria-level="1">
            {
              <Locale
                en="Submitted Patients"
                zh_hk="病人已提交"
                zh_cn="病人已提交"
              />
            }
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddPatientList" class="ion-padding">
        {error ? (
          renderError(error, context)
        ) : (
          <>
            <p>
              {
                <Locale
                  en="Your submission is received"
                  zh_hk="已收到您的提交"
                  zh_cn="已收到您的提交"
                />
              }{' '}
              (#{id}).
            </p>
            <Link href="/patient-list" tagName="ion-button">
              {
                <Locale
                  en="Back to Patients"
                  zh_hk="返回病人界面"
                  zh_cn="返回病人界面"
                />
              }
            </Link>
          </>
        )}
      </ion-content>
    </>
  )
}

let routes = {
  '/patient-list': {
    title: title(pageTitle),
    description: 'TODO',
    node: page,
  },
  '/patient-list/add': {
    title: title(addPageTitle),
    description: 'TODO',
    node: <AddPage />,
    streaming: false,
  },
  '/patient-list/add/submit': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <Submit />,
    streaming: false,
  },
  '/patient-list/result': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <SubmitResult />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
