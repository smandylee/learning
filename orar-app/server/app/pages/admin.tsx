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
import { getAuthRows, getAuthUserRole } from '../auth/user.js'
import { fitIonFooter } from '../styles/mobile-style.js'
import { selectIonTab } from '../styles/mobile-style.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { Locale, Title } from '../components/locale.js'
import { db } from '../../../db/db.js'
import { MINUTE } from '@beenotung/tslib/time.js'
import { proxy } from '../../../db/proxy.js'
import DateTimeText, { toLocaleDateTimeString } from '../components/datetime.js'

let style = Style(/* css */ `
#Admin {

}
`)

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title role="heading" aria-level="1">
          <Locale en="Verification Code" zh_hk="驗證碼" zh_cn="验证码" />
        </ion-title>
        <ion-buttons slot="end">
          <ion-button onclick="remount()">
            <ion-icon name="refresh"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content id="Admin" class="ion-padding" color="light">
      <Main />
    </ion-content>
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('admin-code')}
    </ion-footer>
    {fitIonFooter}
  </>
)

let select_code = db
  .prepare<{ request_time_limit: number }, number>(
    /* sql */ `
select id
from verification_code
where request_time >= :request_time_limit
order by id desc
`,
  )
  .pluck()

function Main(attrs: {}, context: Context) {
  let role = getAuthUserRole(context)
  if (role != 'admin') {
    throw 'This page is only available for admin.'
  }
  let now = Date.now()
  let request_time_limit = now - 15 * MINUTE
  let ids = select_code.all({ request_time_limit })
  return (
    <>
      <p>{ids.length} records in last 15 minutes</p>
      <ion-list mode="ios" inset style="margin-left: 0; margin-right: 0">
        {mapArray(ids, id => {
          let row = proxy.verification_code[id]
          let email = row.email
          let tel = row.tel?.replace('+852', '')
          if (tel) {
            tel = tel.slice(0, 4) + '-' + tel.slice(4)
          }
          return (
            <ion-item>
              <ion-label>
                <ion-buttons>
                  {email ? (
                    <>
                      <ion-button>{email}</ion-button>
                      {' • '}
                    </>
                  ) : null}
                  {tel ? (
                    <>
                      <ion-button
                        size="large"
                        onclick={`window.open('tel:${row.tel}')`}
                      >
                        {tel}
                      </ion-button>
                      {' • '}
                    </>
                  ) : null}
                  <ion-button size="large">
                    {formatCode(row.passcode)}
                  </ion-button>
                </ion-buttons>
              </ion-label>
              <div>
                <ion-label>
                  {toLocaleDateTimeString(row.request_time, context, {
                    hour12: false,
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </ion-label>
              </div>
            </ion-item>
          )
        })}
      </ion-list>
    </>
  )
}

function formatCode(code: string) {
  return code.slice(0, 3) + '-' + code.slice(3)
}

let routes = {
  '/admin/code': {
    title: (
      <Title
        t={<Locale en="Verification Code" zh_hk="驗證碼" zh_cn="验证码" />}
      />
    ),
    description: 'View verification codes to assist general public on-boarding',
    node: page,
  },
} satisfies Routes

export default { routes }
