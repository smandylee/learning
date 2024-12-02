import { o } from '../jsx/jsx.js'
import { filter } from 'better-sqlite3-proxy'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  ExpressContext,
  getContextFormBody,
  throwIfInAPI,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { object, string } from 'cast.ts'
import { Link, Redirect } from '../components/router.js'
import { renderError } from '../components/error.js'
import {
  eraseUserIdFromCookie,
  getAuthUser,
  getAuthUserRole,
} from '../auth/user.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { selectIonTab, fitIonFooter } from '../styles/mobile-style.js'
import { IonButton } from '../components/ion-button.js'
import { Patient, proxy } from '../../../db/proxy.js'
import { formatTel } from '../format/tel.js'
import { BackToLink } from '../components/back-to-link.js'
import { Locale } from '../components/locale.js'
import { translateGender } from '../translate/gender.js'
import { actionListUrl } from './action-list.js'
import { getUserNickname } from '../format/nickname.js'

let pageTitle = 'Profile'
let addPageTitle = 'Add App Profile'

let style = Style(/* css */ `
#AppProfile {

}

#AppProfile .relative-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem 0;
}
`)

function Page(attrs: { title: string }, context: Context) {
  return (
    <>
      {style}
      <Header title={attrs.title} />
      <ion-content id="AppProfile" class="ion-padding" color="light">
        <Main />
      </ion-content>
      <Footer />
    </>
  )
}

function Header(attrs: { title: string }, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let id = +params.get('id')!
  return (
    <ion-header>
      <ion-toolbar color="primary">
        {id ? (
          <IonBackButton
            href="/patient-list"
            backText="Patients"
            color="light"
          />
        ) : null}
        <ion-title role="heading" aria-level="1">
          {attrs.title}
        </ion-title>
      </ion-toolbar>
    </ion-header>
  )
}

function Footer(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let id = +params.get('id')!
  if (id) return null
  return (
    <>
      <ion-footer>
        {appIonTabBar}
        {selectIonTab('profile')}
      </ion-footer>
      {fitIonFooter}
    </>
  )
}

function PatientProfile(
  attrs: { patient_id: number },
  context: DynamicContext,
) {
  let { patient_id } = attrs
  let patient = proxy.patient[patient_id]
  if (!patient) {
    return (
      <div>
        <p class="error">
          <Locale
            en={`Patient #${patient_id} is not found.`}
            zh_hk={`找不到病人 #${patient_id} 。`}
            zh_cn={`找不到病人 #${patient_id} 。`}
          />
        </p>
        <BackToLink
          title={<Locale en="Patient List" zh_hk="病人列表" zh_cn="病人列表" />}
          href="/patient-list"
        />
      </div>
    )
  }
  let user = patient.user!
  let relatives = filter(proxy.relative, { patient_id: patient.id! })
  let address = proxy.address[patient.address_id!]
  let reports = filter(proxy.diagnosis_report, { patient_id: patient.id! })

  return (
    <>
      <div
        style="
        display: flex;
        justify-content: center;
        align-items: center;
        margin: 1rem;
        flex-direction: column;
      "
      >
        <div
          style="
          background-color: white;
          width: 100px;
          height: 100px;
          border-radius: 100%;
        "
        ></div>
        <ion-button
          style="margin-top: 0.5rem; margin-bottom: -0.5rem"
          mode="md"
          hidden
        >
          <Locale en="Edit" zh_hk="編輯" zh_cn="编辑" />
        </ion-button>
      </div>
      <ion-list inset mode="ios">
        <ion-list-header>
          <Locale en="Patient" zh_hk="病人" zh_cn="病人" /> • {patient.code}
        </ion-list-header>
        <ion-item>
          <b>
            <Locale en="Nickname" zh_hk="稱呼" zh_cn="称呼" />
          </b>
          : {getUserNickname(user, context)}
        </ion-item>
        <ion-item>
          <b>
            <Locale en="Full Name" zh_hk="全名" zh_cn="全名" />
          </b>
          : {user.fullname}
        </ion-item>
        <ion-item>
          <b>
            <Locale en="Gender" zh_hk="性別" zh_cn="性别" />
          </b>
          : {translateGender(user.gender, context)}
        </ion-item>
        <ion-item>
          <b>
            <Locale en="Date of Birth" zh_hk="出生日期" zh_cn="出生日期" />
          </b>
          : {patient.birthday_year}-{patient.birthday_month}-
          {patient.birthday_day}
        </ion-item>
        {address ? (
          <ion-item>
            <div>
              <b>
                <Locale en="Address" zh_hk="地址" zh_cn="地址" />
              </b>
              :
              <div>
                Room {address.room}, {address.floor}/F, {address.building}
              </div>
              <div>
                Phase {address.phase}, {address.estate}
              </div>
              <div>
                {address.street_number} {address.street}, {address.district}
              </div>
              <div>
                {address.region}, {address.city}
              </div>
            </div>
          </ion-item>
        ) : null}
      </ion-list>
      <ion-list inset mode="ios">
        <ion-list-header>
          <Locale en="Diagnosis Report" zh_hk="診斷報告" zh_cn="诊断报告" />
        </ion-list-header>
        {reports.length === 0 ? (
          <ion-item>
            <Locale
              en="No diagnosis report."
              zh_hk="未有診斷報告。"
              zh_cn="未有诊断报告。"
            />
          </ion-item>
        ) : null}
        {mapArray(reports, report => (
          <Link tagName="ion-item" href="#">
            {report.diagnosis_time}
          </Link>
        ))}
        <Link
          tagName="ion-item"
          href={actionListUrl({ type: 'diagnose', patient: patient_id })}
        >
          <Locale en="Perform diagnosis" zh_hk="進行診斷" zh_cn="进行诊断" />
        </Link>
      </ion-list>
      <ion-list inset mode="ios">
        <ion-list-header>
          <Locale en="Training" zh_hk="訓練" zh_cn="训练" />
        </ion-list-header>
      </ion-list>
      <ion-list inset mode="ios">
        <ion-list-header>
          <Locale en="Relatives" zh_hk="親屬" zh_cn="亲属" />
          <ion-button color="primary" size="small">
            <ion-icon name="add" slot="start"></ion-icon>
            <Locale en="Add" zh_hk="添加" zh_cn="添加" />
          </ion-button>
        </ion-list-header>
        {relatives.length === 0 ? (
          <ion-item>
            <Locale en="No relatives." zh_hk="未有親屬。" zh_cn="未有亲属。" />
          </ion-item>
        ) : null}
        {mapArray(relatives, relative => (
          <ion-item>
            <div class="relative-info">
              <ion-text color="primary">{relative.relationship}</ion-text>
              <div>{relative.fullname || relative.nickname}</div>
              <div>
                <a href={`tel:${relative.tel}`}>
                  {formatTel(relative.tel ?? '')}
                </a>
              </div>
              <div>
                <a href={`mailto:${relative.email}`}>{relative.email}</a>
              </div>
            </div>
            <ion-button slot="end" hidden>
              <Locale en="Edit" zh_hk="編輯" zh_cn="编辑" />
            </ion-button>
          </ion-item>
        ))}
      </ion-list>
      <div class="ion-padding-horizontal">
        <ion-button color="dark" href="/logout" fill="block">
          <Locale en="Logout" zh_hk="登出" zh_cn="登出" />
        </ion-button>
      </div>
    </>
  )
}

function ClinicianProfile(
  attrs: {
    clinician_id: number
  },
  context: DynamicContext,
) {
  let { clinician_id } = attrs
  let clinician = proxy.clinician[clinician_id]
  if (!clinician) {
    return (
      <div>
        <p class="error">
          <Locale
            en={`Clinician #${clinician_id} is not found.`}
            zh_hk={`臨床醫師 #${clinician_id} 不存在。`}
            zh_cn={`临床医生 #${clinician_id} 不存在。`}
          />
        </p>
        <IonButton url="/logout">
          <Locale en="Switch Role" zh_hk="轉換角色" zh_cn="转换角色" />
        </IonButton>
      </div>
    )
  }
  let user = clinician.user!
  let address = clinician.address!
  return (
    <>
      <div
        style="
        display: flex;
        justify-content: center;
        align-items: center;
        margin: 1rem;
        flex-direction: column;
      "
      >
        <div
          style="
          background-color: white;
          width: 100px;
          height: 100px;
          border-radius: 100%;
        "
        ></div>
        <ion-button
          style="margin-top: 0.5rem; margin-bottom: -0.5rem"
          mode="md"
          hidden
        >
          <Locale en="Edit" zh_hk="編輯" zh_cn="编辑" />
        </ion-button>
      </div>
      <ion-list inset mode="ios">
        <ion-list-header>
          <Locale en="Clinician" zh_hk="臨床醫師" zh_cn="临床医生" /> •{' '}
          {clinician.code}
        </ion-list-header>
        <ion-item>
          <b>
            <Locale en="Nickname" zh_hk="稱呼" zh_cn="称呼" />
          </b>
          : {getUserNickname(user, context)}
        </ion-item>
        <ion-item>
          <b>
            <Locale en="Full Name" zh_hk="全名" zh_cn="全名" />
          </b>
          : {user.fullname}
        </ion-item>
        <ion-item>
          <b>
            <Locale en="Gender" zh_hk="性別" zh_cn="性别" />
          </b>
          : {translateGender(user.gender, context)}
        </ion-item>
        {address ? (
          <ion-item>
            <div class="ion-padding-vertical padding-half">
              <b>
                <Locale en="Address" zh_hk="地址" zh_cn="地址" />
              </b>
              :
              <div>
                Room {address.room}, {address.floor}/F, {address.building}
              </div>
              <div>
                Phase {address.phase}, {address.estate}
              </div>
              <div>
                {address.street_number} {address.street}, {address.district}
              </div>
              <div>
                {address.region}, {address.city}
              </div>
            </div>
          </ion-item>
        ) : null}
      </ion-list>
      <div class="ion-padding-horizontal">
        <ion-button color="dark" href="/logout">
          <Locale en="Logout" zh_hk="登出" zh_cn="登出" />
        </ion-button>
      </div>
    </>
  )
}

function Main(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  if (!user) {
    return (
      <div>
        <p class="error">
          <Locale
            en="This page is only available to logged in users."
            zh_hk="此頁只供已登入用戶使用。"
            zh_cn="此页只供已登录用户使用。"
          />
        </p>
        <IonButton url="/">
          <Locale en="Login" zh_hk="登入" zh_cn="登录" />
        </IonButton>
      </div>
    )
  }
  let role = getAuthUserRole(context)
  let params = new URLSearchParams(context.routerMatch?.search)
  let id = +params.get('id')!
  if (id && role === 'clinician') {
    return <PatientProfile patient_id={id} />
  }
  if (id && role !== 'clinician') {
    return (
      <div>
        <p class="error">
          <Locale
            en="Only clinicians can view patient profiles."
            zh_hk="只有臨床醫師可以查看病人資料。"
            zh_cn="只有临床医生可以查看患者资料。"
          />
        </p>
        <IonButton url="/logout">
          <Locale en="Switch Role" zh_hk="轉換角色" zh_cn="转换角色" />
        </IonButton>
      </div>
    )
  }
  if (role === 'clinician') {
    return <ClinicianProfile clinician_id={user.id!} />
  }
  if (role === 'patient') {
    return <PatientProfile patient_id={user.id!} />
  }
  return (
    <div>
      <p class="error">
        <Locale
          en="This is page is only for clinicians and patients."
          zh_hk="此頁只供臨床醫師及病人使用。"
          zh_cn="此页只供临床医生及患者使用。"
        />
      </p>
      <IonButton url="/logout">
        <Locale en="Switch Role" zh_hk="轉換角色" zh_cn="转换角色" />
      </IonButton>
    </div>
  )
}

let addPage = (
  <>
    {Style(/* css */ `
#AddAppProfile .hint {
  margin-inline-start: 1rem;
  margin-block: 0.25rem;
}
`)}
    <ion-header>
      <ion-toolbar>
        <IonBackButton href="/app/profile" backText={pageTitle} />
        <ion-title role="heading" aria-level="1">
          {addPageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="AddAppProfile" class="ion-padding">
      <form
        method="POST"
        action="/app/profile/add/submit"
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
    return <Redirect href={`/app/profile/result?id=${id}`} />
  } catch (error) {
    throwIfInAPI(error, '#add-message', context)
    return (
      <Redirect
        href={
          '/app/profile/result?' + new URLSearchParams({ error: String(error) })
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
          <IonBackButton href="/app/profile/add" backText="Form" />
          <ion-title role="heading" aria-level="1">
            Submitted {pageTitle}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddAppProfile" class="ion-padding">
        {error ? (
          renderError(error, context)
        ) : (
          <>
            <p>Your submission is received (#{id}).</p>
            <Link href="/app/profile" tagName="ion-button">
              Back to {pageTitle}
            </Link>
          </>
        )}
      </ion-content>
    </>
  )
}

function Logout(attrs: {}, context: ExpressContext) {
  eraseUserIdFromCookie(context.res)
  // context.res.clearCookie('lang')
  return <Redirect href="/" />
}

let routes = {
  '/app/profile': {
    resolve(context) {
      let params = new URLSearchParams(context.routerMatch?.search)
      let id = +params.get('id')!
      let t = id
        ? Locale(
            { en: 'Patient Profile', zh_hk: '病人資料', zh_cn: '病人资料' },
            context,
          )
        : Locale(
            { en: 'Profile', zh_hk: '個人資料', zh_cn: '个人资料' },
            context,
          )
      return {
        title: title(t),
        description: 'Profile page',
        node: <Page title={t} />,
      }
    },
  },
  '/app/profile/add': {
    title: title(addPageTitle),
    description: 'TODO',
    node: <AddPage />,
    streaming: false,
  },
  '/app/profile/add/submit': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <Submit />,
    streaming: false,
  },
  '/app/profile/result': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <SubmitResult />,
    streaming: false,
  },
  '/logout': {
    title: apiEndpointTitle,
    description: 'logout user session',
    node: <Logout />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
