import { apiEndpointTitle, config, title } from '../../config.js'
import { commonTemplatePageText } from '../components/common-template.js'
import { Link, Redirect } from '../components/router.js'
import {
  Context,
  DynamicContext,
  ExpressContext,
  getContextFormBody,
  getStringCasual,
} from '../context.js'
import { o } from '../jsx/jsx.js'
import { Routes, StaticPageRoute } from '../routes.js'
import { renderError } from '../components/error.js'
import { proxy } from '../../../db/proxy.js'
import { find } from 'better-sqlite3-proxy'
import { comparePassword } from '../../hash.js'
import { UserMessageInGuestView } from './profile.js'
import { getAuthIds, writeAuthIdsToCookie } from '../auth/user.js'
import Style from '../components/style.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { wsStatus } from '../components/ws-status.js'
import { to_full_hk_mobile_phone } from '@beenotung/tslib'

let style = Style(/* css */ `
#login .field {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}
`)

let LoginPage = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <IonBackButton href="/app/profile" backText="Profile" color="light" />
        <ion-title>Login</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding" color="light">
      <div id="login">
        <Main />
      </div>
      {wsStatus.safeArea}
    </ion-content>
  </>
)

function Main(_attrs: {}, context: Context) {
  let ids = getAuthIds(context)
  let user_id = ids.user_id
  return user_id ? <UserMessageInGuestView user_id={user_id} /> : guestView
}

let guestView = (
  <>
    <div
      style="
        display: flex;
        justify-content: center;
        margin: 1rem;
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
    </div>
    <div class="ion-text-center">Login / Register using Email or SMS</div>
    <form method="POST" action="/verify/submit" onsubmit="emitForm(event)">
      <ion-list inset mode="ios">
        <ion-item>
          <ion-input
            label="Email"
            label-placement="floating"
            type="email"
            name="email"
            autocomplete="email"
          ></ion-input>
        </ion-item>
        <ion-item>
          <ion-input
            label="Mobile"
            label-placement="floating"
            type="tel"
            name="tel"
            autocomplete="tel"
          ></ion-input>
        </ion-item>
      </ion-list>
      <div class="ion-text-center ion-margin">
        <ion-button type="submit" color="tertiary">
          Submit
        </ion-button>
      </div>
    </form>
    <form>
      <ion-list inset mode="ios">
        <ion-item>
          <ion-input
            label="Verification Code"
            label-placement="floating"
            type="text"
            name="code"
            inputmode="numeric"
            autocomplete="off"
          ></ion-input>
        </ion-item>
      </ion-list>
      <div class="ion-text-center ion-margin">
        <ion-button type="submit" color="tertiary">
          Verify
        </ion-button>
      </div>
    </form>
    {config.use_social_login ? (
      <>
        <div class="or-line flex-center">or</div>
        <div class="ion-text-center ion-margin">
          <ion-button fill="block">
            <ion-icon name="logo-google" slot="start"></ion-icon>
            Login with Google
          </ion-button>
          <ion-button fill="block">
            <ion-icon name="logo-apple" slot="start"></ion-icon>
            Login with Apple
          </ion-button>
          <ion-button fill="block">
            <ion-icon name="logo-facebook" slot="start"></ion-icon>
            Login with Facebook
          </ion-button>
        </div>
      </>
    ) : null}
  </>
)

let codes: Record<string, string> = {
  not_found: 'user not found',
  no_pw: config.use_social_login
    ? 'password is not set, did you use email/sms verification or social login?'
    : 'password is not set, did you use email/sms verification?',
  wrong_email: 'wrong email or password',
  wrong_id: 'wrong username, phone number or password',
  ok: 'login successfully',
}

function Message(_attrs: {}, context: DynamicContext) {
  let code = new URLSearchParams(context.url.split('?').pop()).get('code')
  if (!code) return null
  return <p class="error">{codes[code] || code}</p>
}

function findUser(loginId: string) {
  if (loginId.includes('@')) {
    return find(proxy.user, { email: loginId })
  }
  let tel = to_full_hk_mobile_phone(loginId)
  return (
    (tel ? find(proxy.user, { tel }) : null) ||
    find(proxy.user, { username: loginId })
  )
}

async function submit(context: ExpressContext) {
  try {
    let body = getContextFormBody(context) || {}
    let loginId = getStringCasual(body, 'loginId')
    let password = getStringCasual(body, 'password')
    let user = findUser(loginId)

    if (!user || !user.id) {
      return <Redirect href="/login?code=not_found" />
    }

    let password_hash = user.password_hash
    if (!password_hash) {
      return <Redirect href="/login?code=no_pw" />
    }

    let matched = await comparePassword({
      password,
      password_hash,
    })

    if (!matched) {
      return loginId.includes('@') ? (
        <Redirect href="/login?code=wrong_email" />
      ) : (
        <Redirect href="/login?code=wrong_id" />
      )
    }

    // TODO resolve clinician_id from DB or url
    writeAuthIdsToCookie(context.res, {
      user_id: user.id,
      clinician_id: null,
    })

    return <Redirect href="/login?code=ok" />
  } catch (error) {
    return (
      <div>
        {renderError(error, context)}
        <Link href="/login">Try again</Link>
      </div>
    )
  }
}

let routes = {
  '/login': {
    title: title('Login'),
    description: `Login to access exclusive content and functionality. Welcome back to our community on ${config.short_site_name}.`,
    menuText: 'Login',
    menuUrl: '/login',
    guestOnly: true,
    node: LoginPage,
  },
  '/login/submit': {
    streaming: false,
    async resolve(context: Context): Promise<StaticPageRoute> {
      return {
        title: apiEndpointTitle,
        description: `login existing account`,
        node: await submit(context as ExpressContext),
      }
    },
  },
} satisfies Routes

export default { routes }
