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
import { apiRoute, Routes } from '../routes.js'
import { proxy } from '../../../db/proxy.js'
import { getAuthUserRole, writeUserIdToCookie } from '../auth/user.js'
import { EarlyTerminate, MessageException } from '../../exception.js'
import { ServerMessage } from '../../../client/types.js'
import { Locale, LocaleVariants, makeReject } from '../components/locale.js'
import { placeholderForAttachRoutes } from '../components/placeholder.js'
import { Router } from 'express'
import { env } from '../../env.js'
import { toRouteUrl } from '../../url.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { email } from 'cast.ts'
import { to_full_hk_mobile_phone } from '@beenotung/tslib'
import {
  checkVerificationCode,
  sendVerificationCode,
} from './verification-code.js'
import { client_config } from '../../../client/client-config.js'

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

let selectRoleShortTitle = (
  <Locale en="Choose role" zh_hk="身份選擇" zh_cn="身份选择" />
)

let sweetAlertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})

let onboardScript = Script(/* javascript */ `

var hasConfirmToRegister = false

function clearVerificationCode() {
  hasConfirmToRegister = false
  notRegisteredContainer.hidden = true
  verificationCodeContainer.hidden = true
  loginButton.hidden = true
  registerButton.hidden = true
  getVerificationCodeButton.hidden = false
}

async function getVerificationCode(mode) {
  if (mode == 'register') {
    hasConfirmToRegister = true
  }
  
  let url = getVerificationCodeButton.dataset.url
  let params = new URLSearchParams()
  params.set('mode', hasConfirmToRegister ? 'register' : 'login')
  params.set('email', OnBoardForm.email?.value || '')
  params.set('tel', OnBoardForm.tel?.value || '')
  params.set('role', OnBoardForm.role.value)
  let res = await fetch(url + '?' + params)
  let json = await res.json()

  if (json.error) {
    showError(json.error)
    return
  }

  let { isFound, uuid, passcode } = json

  // let user confirm before register
  if (!isFound && !hasConfirmToRegister) {
    notRegisteredContainer.hidden = false
    getVerificationCodeButton.hidden = true
    return
  }
  notRegisteredContainer.hidden = true
  getVerificationCodeButton.hidden = false

  // cool down before allow user to request verification code again
  let coolDownInterval = 3000
  getVerificationCodeButton.disabled = true
  setTimeout(() => {
    getVerificationCodeButton.disabled = false
  }, coolDownInterval)

  // show verification code input and login/register button
  verificationCodeContainer.hidden = false
  loginButton.hidden = !isFound
  registerButton.hidden = isFound

  OnBoardForm.code.closest('ion-input').value = passcode || ''
  OnBoardForm.uuid.value = uuid || ''

  console.log({ isFound, mode, loginButton, registerButton })
}

async function submitVerificationCode() {
  let url = loginButton.dataset.url
  let params = new URLSearchParams()
  params.set('uuid', OnBoardForm.uuid.value)
  params.set('code', OnBoardForm.code.value)
  params.set('email', OnBoardForm.email?.value || '')
  params.set('tel', OnBoardForm.tel?.value || '')
  params.set('role', OnBoardForm.role.value)
  let res = await fetch(url + '?' + params)
  let json = await res.json()

  if (json.error) {
    showError(json.error)
    return
  }

  let { user_id, message } = json

  function switchPage() {
    window.location.href = '/app/home'
  }

  showAlert(message, 'success').then(switchPage)
  setTimeout(switchPage, ${client_config.toast_duration})
}
`)

function OnBoardPage(
  attrs: { role: 'clinician' | 'patient' },
  context: Context,
) {
  let { role } = attrs
  return (
    <Page
      id="OnBoardPage"
      title={
        role == 'clinician' ? (
          <Locale
            en="Clinician OnBoarding"
            zh_hk="治療師登入"
            zh_cn="治疗师登录"
          />
        ) : (
          <Locale
            en="Service User OnBoarding"
            zh_hk="服務使用者登入"
            zh_cn="服务使用者登入"
          />
        )
      }
      headerColor="primary"
      backHref="/"
      backText={selectRoleShortTitle}
      backColor="light"
      contentColor="light"
    >
      <form method="GET" action="/role/submit" id="OnBoardForm">
        <input type="hidden" name="role" value={role} />
        <input type="hidden" name="uuid" />
        <ion-list inset mode="ios">
          <ion-item>
            {role == 'clinician' ? (
              <ion-input
                label={Locale(
                  {
                    en: 'Email',
                    zh_hk: '電郵地址',
                    zh_cn: '邮箱地址',
                  },
                  context,
                )}
                label-placement="floating"
                type="email"
                name="email"
                autocomplete="email"
                oninput="clearVerificationCode()"
              ></ion-input>
            ) : (
              <ion-input
                label={Locale(
                  {
                    en: 'Phone Number',
                    zh_hk: '電話號碼',
                    zh_cn: '电话号码',
                  },
                  context,
                )}
                label-placement="floating"
                type="tel"
                name="tel"
                autocomplete="tel"
                oninput="clearVerificationCode()"
              ></ion-input>
            )}
          </ion-item>
        </ion-list>
        <div class="ion-text-center">
          <ion-button
            id="getVerificationCodeButton"
            type="button"
            onclick="getVerificationCode()"
            data-url={toRouteUrl(routes, '/role/request-verification-code')}
          >
            {
              <Locale
                en="Get Verification Code"
                zh_hk="獲取驗證碼"
                zh_cn="获取验证码"
              />
            }
          </ion-button>
        </div>
        <div id="notRegisteredContainer" hidden>
          <p>
            <Locale
              en={`This ${role == 'clinician' ? 'email' : 'phone number'} is not registered, you can continue register or correct typo.`}
              zh_hk={`這個${role == 'clinician' ? '電郵地址' : '電話號碼'}未註冊，你可以繼續註冊或更正錯字。`}
              zh_cn={`这个${role == 'clinician' ? '邮箱地址' : '电话号码'}未注册，你可以继续注册或更正错字。`}
            />
          </p>
          <div class="ion-text-center">
            <ion-button type="button" onclick="getVerificationCode('register')">
              {
                <Locale
                  en="Continue Register"
                  zh_hk="繼續註冊"
                  zh_cn="继续注册"
                />
              }
            </ion-button>
          </div>
        </div>
        <ion-list inset mode="ios" id="verificationCodeContainer" hidden>
          <ion-item>
            <ion-input
              label={Locale(
                {
                  en: 'Verification Code',
                  zh_hk: '驗證碼',
                  zh_cn: '验证码',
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
          <ion-button
            type="button"
            id="loginButton"
            hidden
            onclick="submitVerificationCode()"
            data-url={toRouteUrl(routes, '/role/submit-verification-code')}
          >
            {<Locale en="Login" zh_hk="登入" zh_cn="登录" />}
          </ion-button>
          <ion-button
            type="button"
            id="registerButton"
            hidden
            onclick="submitVerificationCode()"
          >
            {<Locale en="Confirm Register" zh_hk="確認註冊" zh_cn="确认注册" />}
          </ion-button>
        </div>
      </form>
      {sweetAlertPlugin.node}
      {onboardScript}
    </Page>
  )
}

let parsers = {
  email: email(),
}

async function requestVerificationCode(
  context: ExpressContext,
): Promise<object> {
  let { req, res } = context
  let email = String(req.query.email || '') || null
  let tel = String(req.query.tel || '') || null
  let role = req.query.role as 'clinician' | 'patient'
  let mode = req.query.mode as 'register' | 'login'

  let reject = makeReject(context)

  let user = null

  if (role == 'clinician') {
    if (!email) {
      return reject({
        en: 'Please input email',
        zh_hk: '請輸入電郵地址',
        zh_cn: '请输入邮箱地址',
      })
    }
    try {
      email = parsers.email.parse(email)
    } catch (error) {
      return reject({
        en: 'Invalid email',
        zh_hk: '無效的電郵地址',
        zh_cn: '无效的邮箱地址',
      })
    }
    user = find(proxy.user, { email })
  }

  if (role == 'patient') {
    if (!tel) {
      return reject({
        en: 'Please input phone number',
        zh_hk: '請輸入電話號碼',
        zh_cn: '请输入电话号码',
      })
    }
    // TODO support mainland china phone number
    tel = to_full_hk_mobile_phone(String(tel || ''))
    if (!tel) {
      return reject({
        en: 'Invalid phone number',
        zh_hk: '無效的電話號碼',
        zh_cn: '无效的电话号码',
      })
    }
    user = find(proxy.user, { tel })
  }

  let isFound = !!user

  // let user confirm before register
  if (!isFound && mode != 'register') {
    return { isFound }
  }

  let { uuid, passcode } = await sendVerificationCode(
    {
      mode: role == 'clinician' ? 'email' : 'sms',
      email,
      tel,
      user_id: user?.id || null,
    },
    context,
  )

  return {
    isFound,
    uuid,
    // TODO remove passcode after demo mode
    passcode,
  }
}

function submitVerificationCode(context: ExpressContext) {
  let { req, res } = context
  let uuid = String(req.query.uuid || '') || null
  let code = String(req.query.code || '') || null
  let email = String(req.query.email || '') || null
  let tel = String(req.query.tel || '') || null
  let role = req.query.role as 'clinician' | 'patient'

  let reject = makeReject(context)

  if (!uuid) {
    throw 'missing uuid'
  }

  if (!code) {
    return reject({
      en: 'Missing verification code',
      zh_hk: '請輸入驗證碼',
      zh_cn: '请输入验证码',
    })
  }

  if (role == 'clinician' && !email) {
    return reject({
      en: 'Missing email',
      zh_hk: '請輸入電郵地址',
      zh_cn: '请输入邮箱地址',
    })
  }

  if (role == 'patient' && !tel) {
    return reject({
      en: 'Missing phone number',
      zh_hk: '請輸入電話號碼',
      zh_cn: '请输入电话号码',
    })
  }

  // normalize phone number, e.g. add '+852' prefix
  if (tel) {
    tel = to_full_hk_mobile_phone(tel)
  }

  let { is_too_much_attempt, is_expired, user_id } = checkVerificationCode({
    uuid,
    code,
    tel,
    email,
  })

  if (!user_id) {
    return is_too_much_attempt
      ? reject({
          en: 'Too much mismatched attempts',
          zh_hk: '太多不匹配的嘗試',
          zh_cn: '太多不匹配的尝试',
        })
      : is_expired
        ? reject({
            en: 'Verification code expired',
            zh_hk: '驗證碼已失效',
            zh_cn: '验证码已失效',
          })
        : reject({
            en: 'Verification code not matched',
            zh_hk: '驗證碼不匹配',
            zh_cn: '验证码不匹配',
          })
  }

  writeUserIdToCookie(res, user_id)

  let message = Locale(
    role == 'clinician'
      ? {
          en: 'Verification successful, welcome clinician',
          zh_hk: '驗證成功，歡迎治療師',
          zh_cn: '验证成功，欢迎治疗师',
        }
      : {
          en: 'Verification successful, welcome service user',
          zh_hk: '驗證成功，歡迎服務使用者',
          zh_cn: '验证成功，欢迎服务使用者',
        },
    context,
  )

  return { user_id, message }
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
    node: <OnBoardPage role="clinician" />,
  },
  '/role/patient': {
    title: title('Patient OnBoarding'),
    description: 'Input your patient code to continue',
    node: <OnBoardPage role="patient" />,
  },
  '/role/request-verification-code': apiRoute({
    description: 'Get verification code for login/register',
    api: requestVerificationCode,
  }),
  '/role/submit-verification-code': apiRoute({
    description: 'Submit verification code',
    api: submitVerificationCode,
  }),
  '/role/submit': {
    title: apiEndpointTitle,
    description: 'Submit clinician or patient code',
    node: <SubmitRole />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
