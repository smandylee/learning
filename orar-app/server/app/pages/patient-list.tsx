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
import { Locale } from '../components/locale.js'
import { renderError } from '../components/error.js'
import { getAuthUser, getAuthUserRole } from '../auth/user.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { proxy } from '../../../db/proxy.js'

let pageTitle = 'Patients'
let addPageTitle = 'Add Patient'

let style = Style(/* css */ `
#PatientList {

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
  let patients = proxy.patient
  return (
    <>
      <ion-list>
        {mapArray(patients, patient => {
          let user = patient.user!
          let gender = user.gender
          return (
            <ion-item
              href={`/app/profile?id=${patient.id}`}
              onclick="emitHref(event)"
            >
              <div>
                <div>
                  {<Locale en="Patient" zh_hk="病人" zh_cn="病人" />} •{' '}
                  {patient.code}
                </div>
                <b>
                  {gender === 'male' ? (
                    <Locale en="Mr. " zh_hk="先生" zh_cn="先生" />
                  ) : gender === 'female' ? (
                    <Locale en="Ms. " zh_hk="女士" zh_cn="女士" />
                  ) : (
                    ''
                  )}
                  {user.last_name?.toUpperCase()} {user.first_name}
                </b>
              </div>
            </ion-item>
          )
        })}
      </ion-list>
      {user ? (
        <Link href="/patient-list/add" tagName="ion-button">
          {<Locale en="Add Patient" zh_hk="添加病人" zh_cn="添加病人" />}
        </Link>
      ) : (
        <p>
          {
            <Locale
              en="You can add patient list after"
              zh_hk="您可以在病人列表後"
              zh_cn="您可以在病人列表后"
            />
          }{' '}
          <Link href="/register">
            {<Locale en="register" zh_hk="註冊" zh_cn="注册" />}
          </Link>
          .
        </p>
      )}
    </>
  )
}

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
                name="title"
                label={Locale(
                  { en: 'Title*:', zh_hk: '稱呼*:', zh_cn: '称呼*:' },
                  context,
                )}
                label-placement="floating"
                required
                minlength="3"
                maxlength="50"
              />
            </ion-item>
            <p class="hint">
              {
                <Locale
                  en="(3-50 characters)"
                  zh_hk="(3-50個字符)"
                  zh_cn="(3-50个字符)"
                />
              }
            </p>
            <ion-item>
              <ion-input
                name="slug"
                label={Locale(
                  {
                    en: 'Slug*: (unique url)',
                    zh_hk: '標識符*: (特別定位符)',
                    zh_cn: '标识符*: (特别定位符)',
                  },
                  context,
                )}
                label-placement="floating"
                required
                pattern="(\w|-|\.){1,32}"
              />
            </ion-item>
            <p class="hint">
              {
                <Locale
                  en="(1-32 characters of: a-z A-Z 0-9 - _ .)"
                  zh_hk="(1-32個字符,包括: a-z A-Z 0-9 - _ .)"
                  zh_cn="(3-50个字符,包括: a-z A-Z 0-9 - _ .)"
                />
              }
            </p>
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
    return <Redirect href={`/patient-list/result?id=${id}`} />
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
