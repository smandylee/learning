import { apiEndpointTitle, title } from '../../config.js'
import { find } from 'better-sqlite3-proxy'
import { BackToLink } from '../components/back-to-link.js'
import { Page } from '../components/page.js'
import { Link, Redirect } from '../components/router.js'
import { Script } from '../components/script.js'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  ExpressContext,
  getContextLanguage,
  setCookieLang,
  WsContext,
} from '../context.js'
import { prerender } from '../jsx/html.js'
import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { proxy } from '../../../db/proxy.js'
import { getAuthUserRole, writeUserIdToCookie } from '../auth/user.js'
import { EarlyTerminate, MessageException } from '../../exception.js'
import { ServerMessage } from '../../../client/types.js'
import { Locale } from '../components/locale.js'
import { placeholderForAttachRoutes } from '../components/placeholder.js'
import { Router } from 'express'
import { env } from '../../env.js'

let sz = env.MODE === 'SZ-demo'

let style = Style(/* css */ `

`)

let script = Script(/* javascript */ `
function initLanguageRadioGroup(){
  let radioGroup = document.getElementById('languageRadioGroup')
  radioGroup.addEventListener('ionChange', async (event) => {
    let lang = event.detail.value
    document.cookie = 'lang=' + lang
    let url = '/set-lang/:lang'.replace(':lang', lang)
    emit(url)
  })
}
initLanguageRadioGroup()
`)

function HomePage(attrs: {}, context: Context) {
  let lang = getContextLanguage(context)
  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar color="primary">
          <ion-title role="heading" aria-level="1">
            <Locale en="Orar App" zh_hk="口復易" zh_cn="口复易" />
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content class="ion-padding">
        <h1>
          <Locale
            en="Choose your language"
            zh_hk="選擇你的語言"
            zh_cn="选择你的语言"
          />
        </h1>
        <ion-list>
          <ion-radio-group id="languageRadioGroup" value={lang}>
            <ion-item>
              <ion-radio value="en">English</ion-radio>
            </ion-item>
            <ion-item>
              <ion-radio value="zh-hk">繁體中文</ion-radio>
            </ion-item>
            <ion-item>
              <ion-radio value="zh-cn">简体中文</ion-radio>
            </ion-item>
          </ion-radio-group>
        </ion-list>

        <h1>
          <Locale
            en="Choose your role"
            zh_hk="選擇你的角色"
            zh_cn="选择你的角色"
          />
        </h1>
        <ion-list>
          {sz ? null : (
            <Link tagName="ion-item" href="/role/clinician">
              <Locale en="Clinician" zh_hk="治療師" zh_cn="治疗师" />
            </Link>
          )}
          <Link tagName="ion-item" href="/role/patient">
            <Locale en="Service User" zh_hk="服務使用者" zh_cn="服务使用者" />
          </Link>
        </ion-list>
      </ion-content>
      {script}
    </>
  )
}

// pre-render into html to reduce time to first contentful paint (FCP)
// homePage = prerender(homePage)

function Home(attrs: {}, context: Context) {
  let role = getAuthUserRole(context)
  if (role === 'clinician') {
    return <Redirect href="/patient-list" />
  } else if (role === 'patient') {
    return <Redirect href="/app/home" />
  } else {
    return <HomePage />
  }
}

function ClinicianPage(attrs: {}, context: Context) {
  return (
    <Page
      id="ClinicianPage"
      title={
        <Locale
          en="Clinician OnBoarding"
          zh_hk="治療師登錄"
          zh_cn="治疗师登录"
        />
      }
      color="primary"
      backHref="/"
      backText="Role"
      backColor="light"
    >
      <form method="GET" action="/role/submit">
        <input type="hidden" name="role" value="clinician" />
        <ion-list>
          <ion-item>
            <ion-input
              label={Locale(
                {
                  en: 'Clinician Code',
                  zh_hk: '治療師代碼',
                  zh_cn: '治疗师代码',
                },
                context,
              )}
              label-placement="floating"
              type="text"
              inputmode="numeric"
              name="code"
            ></ion-input>
          </ion-item>
        </ion-list>
        <div class="ion-text-center">
          <ion-button type="submit">
            {<Locale en="Continue" zh_hk="繼續" zh_cn="继续" />}
          </ion-button>
        </div>
      </form>
    </Page>
  )
}

function PatientPage(attrs: {}, context: Context) {
  return (
    <Page
      id="PatientPage"
      title={
        <Locale
          en="Service User OnBoarding"
          zh_hk="服務使用者登入"
          zh_cn="服务使用者登入"
        />
      }
      color="primary"
      backHref="/"
      backText={<Locale en="Role" zh_hk="角色選擇" zh_cn="角色选择" />}
      backColor="light"
    >
      <form method="GET" action="/role/submit">
        <input type="hidden" name="role" value="patient" />
        <ion-list>
          <ion-item>
            <ion-input
              label={Locale(
                {
                  en: 'Service User Code',
                  zh_hk: '服務使用者代碼',
                  zh_cn: '服务使用者代码',
                },
                context,
              )}
              label-placement="floating"
              type="text"
              inputmode="numeric"
              name="code"
            ></ion-input>
          </ion-item>
        </ion-list>
        <div class="ion-text-center">
          <ion-button type="submit">
            <Locale en="Continue" zh_hk="繼續" zh_cn="继续" />
          </ion-button>
        </div>
      </form>
    </Page>
  )
}

function SubmitRole(attrs: {}, context: ExpressContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let code = params.get('code')
  let role = params.get('role')
  if (role === 'clinician') {
    let clinician = find(proxy.clinician, { code })
    if (!clinician) {
      return (
        <Page
          id="SubmitPage"
          title={<Locale en="OnBoarding" zh_hk="登錄" zh_cn="登录" />}
          backHref="/role/clinician"
        >
          <p class="error">
            {
              <Locale
                en="Invalid clinician code"
                zh_hk="治療師編號錯誤"
                zh_cn="治疗师编号错误"
              />
            }
          </p>
          <BackToLink
            title={
              <Locale
                en="Clinician Onboarding"
                zh_hk="治療師登錄"
                zh_cn="治疗师登录"
              />
            }
            href="/role/clinician"
          />
        </Page>
      )
    }
    writeUserIdToCookie(context.res, clinician.id!)
    return <Redirect href="/patient-list" />
  } else if (role === 'patient') {
    let patient = find(proxy.patient, { code })
    if (!patient) {
      return (
        <Page
          id="SubmitPage"
          title={<Locale en="OnBoarding" zh_hk="登錄" zh_cn="登录" />}
          backHref="/role/patient"
        >
          <p class="error">
            {
              <Locale
                en="Invalid service user code"
                zh_hk="服務使用者編號錯誤"
                zh_cn="服务使用者编号错误"
              />
            }
          </p>
          <BackToLink
            title={
              <Locale
                en="Service User Onboarding"
                zh_hk="服務使用者登錄"
                zh_cn="服务使用者登录"
              />
            }
            href="/role/patient"
          />
        </Page>
      )
    }
    writeUserIdToCookie(context.res, patient.id!)
    return <Redirect href="/app/home" />
  } else {
    return (
      <Page
        id="SubmitPage"
        title={<Locale en="Onboarding" zh_hk="登錄" zh_cn="登录" />}
        backHref="/role/clinician"
      >
        <p class="error">Invalid role</p>
        <BackToLink
          title={<Locale en="Onboarding" zh_hk="登錄" zh_cn="登录" />}
          href="/"
        />
      </Page>
    )
  }
}

function SetLang(attrs: {}, context: WsContext) {
  let lang = context.routerMatch?.params.lang
  setCookieLang(context, lang)
  throw new MessageException([
    'batch',
    [
      ['add-class', 'body', 'no-animation'],
      ['redirect', '/'],
    ],
  ])
}

let routes = {
  '/': {
    title: title('Get started'),
    description: 'Get started on Orar App as a clinician or patient',
    node: <Home />,
  },
  '/set-lang/:lang': {
    title: apiEndpointTitle,
    description: 'Set language',
    node: <SetLang />,
  },
  '/role/clinician': {
    title: title('Clinician OnBoarding'),
    description: 'Input your clinician code to continue',
    node: <ClinicianPage />,
  },
  '/role/patient': {
    title: title('Patient OnBoarding'),
    description: 'Input your patient code to continue',
    node: <PatientPage />,
  },
  '/role/submit': {
    title: apiEndpointTitle,
    description: 'Submit clinician or patient code',
    node: <SubmitRole />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
