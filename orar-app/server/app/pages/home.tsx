import { apiEndpointTitle, title } from '../../config.js'
import { count, find } from 'better-sqlite3-proxy'
import { Page } from '../components/page.js'
import { Link, Redirect } from '../components/router.js'
import { Script } from '../components/script.js'
import Style from '../components/style.js'
import {
  Context,
  ExpressContext,
  setCookieLang,
  WsContext,
} from '../context.js'
import { o } from '../jsx/jsx.js'
import { apiRoute, Routes } from '../routes.js'
import { proxy } from '../../../db/proxy.js'
import { getAuthUserRole, writeAuthIdsToCookie } from '../auth/user.js'
import { MessageException } from '../../exception.js'
import { Locale, makeReject, Title } from '../components/locale.js'
import { toRouteUrl } from '../../url.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { email } from 'cast.ts'
import { to_full_hk_mobile_phone } from '@beenotung/tslib'
import {
  checkVerificationCode,
  sendVerificationCode,
} from './verification-code.js'
import { client_config } from '../../../client/client-config.js'
import { LanguageRadioGroup } from '../components/language-radio-group.js'
import { renderError } from '../components/error.js'
import { comparePassword } from '../../hash.js'
import { env } from '../../env.js'
import { hasActiveFormula } from '../../../client/action-analyser.js'

let soft_launch = env.MODE === 'soft-launch'

let clinician_onboard_title = (
  <Locale en="Clinician OnBoarding" zh_hk="治療師登入" zh_cn="治疗师登录" />
)

let service_user_onboard_title = (
  <Locale
    en="Service User OnBoarding"
    zh_hk="服務使用者登入"
    zh_cn="服务使用者登录"
  />
)

let general_public_onboard_title = (
  <Locale
    en="General Public OnBoarding"
    zh_hk="公眾人士登入"
    zh_cn="公众人士登录"
  />
)

let admin_onboard_title = (
  <Locale en="Admin OnBoarding" zh_hk="管理員登入" zh_cn="管理员登录" />
)

let style = Style(/* css */ `

`)

let script = Script(/* javascript */ `

`)

function HomePage(attrs: {}, context: Context) {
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
          <LanguageRadioGroup />
        </ion-list>

        <h1>
          <Locale
            en="Choose your role"
            zh_hk="選擇你的角色"
            zh_cn="选择你的角色"
          />
        </h1>
        <ion-list>
          <Link tagName="ion-item" href="/role/clinician" hidden={soft_launch}>
            <Locale en="Clinician" zh_hk="治療師" zh_cn="治疗师" />
          </Link>
          <Link
            tagName="ion-item"
            href="/role/service-user"
            hidden={soft_launch}
          >
            <Locale en="Service User" zh_hk="服務使用者" zh_cn="服务使用者" />
          </Link>
          <Link tagName="ion-item" href="/role/general-public">
            <Locale en="General Public" zh_hk="公眾人士" zh_cn="公众人士" />
          </Link>
          <Link tagName="ion-item" href="/role/admin">
            <Locale en="Admin" zh_hk="管理員" zh_cn="管理员" />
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
  } else if (role === 'patient' || role == 'general_public') {
    return <Redirect href="/app/home" />
  } else if (role == 'admin') {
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
  let params = new URLSearchParams()
  params.set('uuid', OnBoardForm.uuid.value)
  params.set('code', OnBoardForm.code.value)
  params.set('email', OnBoardForm.email?.value || '')
  params.set('tel', OnBoardForm.tel?.value || '')
  params.set('username', OnBoardForm.username?.value || '')
  params.set('password', OnBoardForm.password?.value || '')
  params.set('role', OnBoardForm.role.value)
  await submitLogin(params)
}

async function submitUsernamePassword() {
  let params = new URLSearchParams()
  params.set('username', OnBoardForm.username.value)
  params.set('password', OnBoardForm.password.value)
  await submitLogin(params)
}

async function submitLogin(params){
  let url = loginButton.dataset.url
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

// TODO allow selecting clinician for service user (non general public)
function OnBoardPage(
  attrs: { role: 'clinician' | 'service-user' | 'general-public' | 'admin' },
  context: Context,
) {
  let { role } = attrs
  function getTitle() {
    switch (role) {
      case 'clinician':
        return clinician_onboard_title
      case 'service-user':
        return service_user_onboard_title
      case 'general-public':
        return general_public_onboard_title
      case 'admin':
        return admin_onboard_title
      default:
        throw 'Unknown Role: ' + role
    }
  }
  function getLoginMethod() {
    switch (role) {
      case 'clinician':
        return 'email' as const
      case 'service-user':
      case 'general-public':
        return 'tel' as const
      case 'admin':
        return 'username' as const
      default:
        throw 'Unknown Role: ' + role
    }
  }
  let loginMethod = getLoginMethod()
  return (
    <Page
      id="OnBoardPage"
      title={getTitle()}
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
          {loginMethod == 'email' ? (
            <ion-item>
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
            </ion-item>
          ) : loginMethod == 'tel' ? (
            <ion-item>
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
            </ion-item>
          ) : loginMethod == 'username' ? (
            <>
              <ion-item>
                <ion-input
                  label={Locale(
                    {
                      en: 'Username',
                      zh_hk: '用戶名',
                      zh_cn: '用户名',
                    },
                    context,
                  )}
                  label-placement="floating"
                  type="text"
                  name="username"
                  autocomplete="username"
                ></ion-input>
              </ion-item>
              <ion-item>
                <ion-input
                  label={Locale(
                    {
                      en: 'Password',
                      zh_hk: '密碼',
                      zh_cn: '密码',
                    },
                    context,
                  )}
                  label-placement="floating"
                  type="password"
                  name="password"
                  autocomplete="current-password"
                ></ion-input>
              </ion-item>
            </>
          ) : (
            renderError('unknown login method', context)
          )}
        </ion-list>
        <div class="ion-text-center">
          <ion-button
            id="getVerificationCodeButton"
            type="button"
            onclick="getVerificationCode()"
            data-url={toRouteUrl(routes, '/role/request-verification-code')}
            hidden={loginMethod == 'username'}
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
          {loginMethod == 'username' ? (
            <ion-button
              type="button"
              id="loginButton"
              onclick="submitUsernamePassword()"
              data-url={toRouteUrl(routes, '/role/submit-login')}
            >
              {<Locale en="Login" zh_hk="登入" zh_cn="登录" />}
            </ion-button>
          ) : (
            <ion-button
              type="button"
              id="loginButton"
              onclick="submitVerificationCode()"
              data-url={toRouteUrl(routes, '/role/submit-verification-code')}
            >
              {<Locale en="Login" zh_hk="登入" zh_cn="登录" />}
            </ion-button>
          )}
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
  let role = req.query.role as
    | 'clinician'
    | 'service-user'
    | 'general-public'
    | 'admin'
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

  if (role == 'service-user' || role == 'general-public') {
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
    passcode: env.MODE == 'UAT' ? passcode : '',
  }
}

function submitVerificationCode(context: ExpressContext) {
  let { req, res } = context
  let uuid = String(req.query.uuid || '') || null
  let code = String(req.query.code || '') || null
  let email = String(req.query.email || '') || null
  let tel = String(req.query.tel || '') || null
  let role = req.query.role as 'clinician' | 'service-user' | 'general-public'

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

  if ((role == 'service-user' || role == 'general-public') && !tel) {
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

  let user = proxy.user[user_id]

  // setup clinician profile
  if (user.email && !(user_id in proxy.clinician)) {
    onboardClinician({ user_id })
  }

  // setup service user profile
  // TODO resolve service_user.clinician_id from DB or url
  let clinician_id = null
  if (user.tel && !count(proxy.service_user, { user_id, clinician_id })) {
    onboardServiceUser({ user_id, clinician_id })
  }

  writeAuthIdsToCookie(res, {
    user_id,
    clinician_id: null,
  })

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

function onboardClinician(input: { user_id: number }) {
  let { user_id } = input
  proxy.clinician[user_id] = {
    code: null,
    address_id: null,
    organization_name: null,
  }
}

function onboardServiceUser(input: {
  user_id: number
  clinician_id: number | null
}) {
  let { user_id, clinician_id } = input
  proxy.service_user.push({
    user_id,
    clinician_id,
    birthday_year: null,
    birthday_month: null,
    birthday_day: null,
    address_id: null,
    code: null,
    has_stroke: null,
    has_high_blood_pressure: null,
    has_high_blood_sugar: null,
    has_high_blood_fat: null,
  })
}

async function submitLogin(context: ExpressContext) {
  let { req, res } = context
  let username = String(req.query.username || '') || null
  let password = String(req.query.password || '') || null

  let reject = makeReject(context)

  if (!username) {
    return reject({
      en: 'Missing username',
      zh_hk: '請輸入用戶名',
      zh_cn: '请输入用户名',
    })
  }

  if (!password) {
    return reject({
      en: 'Missing password',
      zh_hk: '請輸入密碼',
      zh_cn: '请输入密码',
    })
  }

  let user = find(proxy.user, { username })

  if (!user) {
    return reject({
      en: 'User not registered',
      zh_hk: '用戶名未註冊',
      zh_cn: '用户名未注册',
    })
  }

  if (!user.is_admin) {
    return reject({
      en: 'User is not admin',
      zh_hk: '用戶名未註冊為管理員',
      zh_cn: '用户名未注册为管理员',
    })
  }

  let password_hash = user.password_hash
  let is_password_matched = !password_hash
    ? password == env.ADMIN_PASSWORD
    : await comparePassword({
        password,
        password_hash,
      })

  if (!is_password_matched) {
    return reject({
      en: 'Wrong password',
      zh_hk: '密碼錯誤',
      zh_cn: '密码错误',
    })
  }

  writeAuthIdsToCookie(res, {
    user_id: user.id!,
    clinician_id: null,
  })

  let message = Locale(
    {
      en: 'Login successful, welcome admin',
      zh_hk: '登入成功，歡迎管理員',
      zh_cn: '登录成功，欢迎管理员',
    },
    context,
  )
  return { user_id: user.id, message }
}

function SetLang(attrs: {}, context: WsContext) {
  let lang = context.routerMatch?.params.lang
  let return_url = (context.args![0] as string) || '/'
  setCookieLang(context, lang)
  throw new MessageException([
    'batch',
    [
      ['add-class', 'body', 'no-animation'],
      ['redirect', return_url],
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
    title: <Title t={clinician_onboard_title} />,
    description: (
      <Locale
        en="Login as a clinician with working email"
        zh_hk="用工作電郵登入治療師帳號"
        zh_cn="用工作邮箱登录治疗师账号"
      />
    ),
    node: <OnBoardPage role="clinician" />,
  },
  '/role/service-user': {
    title: <Title t={service_user_onboard_title} />,
    description: (
      <Locale
        en="Login as a service user with phone number"
        zh_hk="用電話號碼登入服務使用者帳號"
        zh_cn="用电话号码登录服务使用者账号"
      />
    ),
    node: <OnBoardPage role="service-user" />,
  },
  '/role/general-public': {
    title: <Title t={general_public_onboard_title} />,
    description: (
      <Locale
        en="Login as a general public with phone number"
        zh_hk="用電話號碼登入公眾人士帳號"
        zh_cn="用电话号码登录公众人士账号"
      />
    ),
    node: <OnBoardPage role="general-public" />,
  },
  '/role/admin': {
    title: <Title t={admin_onboard_title} />,
    description: (
      <Locale
        en="Login as a admin with password"
        zh_hk="用密碼登入管理員帳號"
        zh_cn="用密码登录管理员账号"
      />
    ),
    node: <OnBoardPage role="admin" />,
  },
  '/role/request-verification-code': apiRoute({
    description: 'Get verification code for login/register',
    api: requestVerificationCode,
  }),
  '/role/submit-verification-code': apiRoute({
    /* for clinician, service user, general public */
    description: 'Submit verification code',
    api: submitVerificationCode,
  }),
  '/role/submit-login': apiRoute({
    /* for admin only */
    description: 'Submit login with username and password',
    api: submitLogin,
  }),
} satisfies Routes

export default { routes }
