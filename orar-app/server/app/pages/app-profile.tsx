import { o } from '../jsx/jsx.js'
import { count, filter } from 'better-sqlite3-proxy'
import { Routes, wsRoute } from '../routes.js'
import { apiEndpointTitle, config, title } from '../../config.js'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  ExpressContext,
  WsContext,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { Link, Redirect } from '../components/router.js'
import {
  AuthRows,
  eraseAuthIdsFromCookie,
  getAuthRows,
  getAuthUserRole,
} from '../auth/user.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { selectIonTab, fitIonFooter } from '../styles/mobile-style.js'
import { IonButton } from '../components/ion-button.js'
import { proxy } from '../../../db/proxy.js'
import { BackToLink } from '../components/back-to-link.js'
import { Locale, LocaleVariants } from '../components/locale.js'
import { translateGender } from '../translate/gender.js'
import { actionListUrl } from './action-list.js'
import { getUserNickname } from '../format/nickname.js'
import { env } from '../../env.js'
import { diagnoseListUrl } from './diagnose-list.js'
import { formatTel, formatTelWithRegion } from '../components/tel.js'
import DateTimeText from '../components/datetime.js'
import { IonItem } from '../components/ion-item.js'
import { trainProgressUrl } from './app-train.js'
import { toRouteUrl } from '../../url.js'
import {
  noAccessToServiceUserMessage,
  serviceUserListTitle,
} from '../components/wording.js'
import { canAccessServiceUser } from '../auth/access-control.js'
import { LanguageRadioGroup } from '../components/language-radio-group.js'
import { vitalSignHistoryUrl } from './vital-sign-history.js'
import { EarlyTerminate } from '../../exception.js'
import { ServerMessage } from '../../../client/types.js'
import { Script } from '../components/script.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { Input } from '../components/input.js'
import Admin from './admin.js'

let dev = env.MODE === 'dev'

let skip_patient_fullname = true
let skip_patient_address = true
let skip_patient_relative = true

let sweetAlertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})

let style = Style(/* css */ `
#AppProfile {

}

#AppProfile .relative-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem 0;
}

#AppProfile .relative-info a {
  text-decoration: none;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
`)

let script = Script(/* js */ `
if (!window.addedProfileChangeListener) {
  window.addedProfileChangeListener = true
  document.body.addEventListener('ionChange', event => {
    let form = event.target.closest('form')
    if (!form || form.id != 'profileForm') return
    let url = event.target.dataset.url
    let name = event.target.name
    let value = event.target.value
    if (url && name) {
      emit(url, value)
    }
  })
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
      {sweetAlertPlugin.node}
      {script}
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
            backText={serviceUserListTitle}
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

function ServiceUserProfile(
  attrs: { service_user_id: number },
  context: DynamicContext,
) {
  let role = getAuthUserRole(context)
  let { service_user_id } = attrs
  let service_user = proxy.service_user[service_user_id]
  if (!service_user) {
    return (
      <div>
        <p class="error">
          <Locale
            en={`Service User #${service_user_id} is not found.`}
            zh_hk={`找不到服務使用者 #${service_user_id} 。`}
            zh_cn={`找不到服务使用者 #${service_user_id} 。`}
          />
        </p>
        <BackToLink title={serviceUserListTitle} href="/patient-list" />
      </div>
    )
  }
  if (!canAccessServiceUser({ service_user_id }, context)) {
    return noAccessToServiceUserMessage
  }
  let user = service_user.user!
  let relatives = filter(proxy.relative, { service_user_id })
  let address = proxy.address[service_user.address_id!]
  let reports = filter(proxy.diagnosis_report, { service_user_id })
  let training_records = count(proxy.action_perform, {
    service_user_id,
    is_training: true,
  })
  return (
    <form id="profileForm">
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
          {role == 'general_public' ? (
            <>
              <Locale en="General Public" zh_hk="公眾人士" zh_cn="公众人士" /> •{' '}
              {service_user_id}
            </>
          ) : (
            <>
              <Locale en="Service User" zh_hk="服務使用者" zh_cn="服务使用者" />{' '}
              • {service_user.code}
            </>
          )}
        </ion-list-header>
        <ion-item>
          <ion-label>
            <Locale en="Phone Number" zh_hk="電話號碼" zh_cn="电话号码" />:{' '}
            {formatTel(user.tel)}
          </ion-label>
        </ion-item>
        <InputField
          field="nickname"
          value={getUserNickname(user, context)}
          type="text"
          label={{ en: 'Nickname', zh_hk: '稱呼', zh_cn: '称呼' }}
        />
        {skip_patient_fullname ? null : (
          <ion-item>
            <b>
              <Locale en="Full Name" zh_hk="全名" zh_cn="全名" />
            </b>
            : {user.fullname}
          </ion-item>
        )}
        <SelectField
          label={{ en: 'Gender', zh_hk: '性別', zh_cn: '性别' }}
          value={user.gender}
          field="gender"
          options={[
            { label: translateGender('male', context), value: 'male' },
            { label: translateGender('female', context), value: 'female' },
            {
              label: translateGender('non-binary', context),
              value: 'non-binary',
            },
          ]}
        />
        <ion-item hidden>
          <b>
            <Locale en="Date of Birth" zh_hk="出生日期" zh_cn="出生日期" />
          </b>
          : {service_user.birthday_year}-{service_user.birthday_month}-
          {service_user.birthday_day}
          <ion-button slot="end" color="primary">
            <Locale en="Edit" zh_hk="編輯" zh_cn="编辑" />
          </ion-button>
        </ion-item>
        {/* TODO improve the date picker for iPhone, it doesn't has numeric keyboard */}
        <InputField
          type="number"
          label={{ en: 'Year of Birth', zh_hk: '出生年份', zh_cn: '出生年份' }}
          value={service_user.birthday_year}
          field="birthday_year"
        />
        <InputField
          type="number"
          label={{ en: 'Month of Birth', zh_hk: '出生月份', zh_cn: '出生月份' }}
          value={service_user.birthday_month}
          field="birthday_month"
        />
        <InputField
          type="number"
          label={{ en: 'Day of Birth', zh_hk: '出生日期', zh_cn: '出生日期' }}
          value={service_user.birthday_day}
          field="birthday_day"
        />
        {!skip_patient_address && address ? (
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
          <Locale
            en="Simplified Medical History"
            zh_hk="簡短病歷"
            zh_cn="简短病历"
          />
        </ion-list-header>

        {/* Stroke */}
        <YesNoField
          label={{
            en: 'Do you have stroke?',
            zh_hk: '你是否患有中風？',
            zh_cn: '你是否患有中风？',
          }}
          value={service_user.has_stroke}
          field="has_stroke"
        />

        {/* 三高: 高血壓、高血糖及高血脂 */}
        <YesNoField
          label={{
            en: 'Do you have high blood pressure?',
            zh_hk: '你是否患有高血壓？',
            zh_cn: '你是否患有高血压？',
          }}
          value={service_user.has_high_blood_pressure}
          field="has_high_blood_pressure"
        />
        <YesNoField
          label={{
            en: 'Do you have high blood sugar?',
            zh_hk: '你是否患有高血糖？',
            zh_cn: '你是否患有高血糖？',
          }}
          value={service_user.has_high_blood_sugar}
          field="has_high_blood_sugar"
        />
        <YesNoField
          label={{
            en: 'Do you have high blood fat?',
            zh_hk: '你是否患有高血脂？',
            zh_cn: '你是否患有高血脂？',
          }}
          value={service_user.has_high_blood_fat}
          field="has_high_blood_fat"
        />
      </ion-list>

      {role != 'clinician' ? null : (
        <ion-list inset mode="ios">
          <ion-list-header>
            <Locale en="Assessment Report" zh_hk="評估報告" zh_cn="评估报告" />
            <IonButton
              color="primary"
              size="small"
              url={
                // dailyTestUrl(patient_id)
                diagnoseListUrl({ service_user: service_user_id })
              }
              disabled={reports.length === 0}
            >
              <Locale en="See all" zh_hk="查看全部" zh_cn="查看全部" />
            </IonButton>
          </ion-list-header>
          {reports.length === 0 ? (
            <ion-item>
              <Locale
                en="No assessment report."
                zh_hk="未有評估報告。"
                zh_cn="未有评估报告。"
              />
            </ion-item>
          ) : null}
          {mapArray(reports, report => (
            <ion-item>
              <Locale en="Started on" zh_hk="開始於" zh_cn="开始于" />{' '}
              <DateTimeText time={report.diagnosis_time} />
            </ion-item>
          ))}
          {role === 'clinician' ? (
            <Link
              tagName="ion-item"
              href={actionListUrl({
                type: 'diagnose',
                service_user: service_user_id,
              })}
            >
              <Locale
                en="Perform assessment"
                zh_hk="進行評估"
                zh_cn="进行评估"
              />
            </Link>
          ) : null}
        </ion-list>
      )}
      <ion-list inset mode="ios">
        <ion-list-header>
          <Locale en="Training Record" zh_hk="訓練紀錄" zh_cn="训练记录" />
          {env.MODE === 'SZ-demo' ? null : (
            <IonButton
              color="primary"
              size="small"
              url={
                // dailyTestUrl(patient_id)
                actionListUrl({
                  type: 'training',
                  service_user: service_user_id,
                  mode: 'view',
                })
              }
              disabled={training_records === 0}
            >
              <Locale en="See all" zh_hk="查看全部" zh_cn="查看全部" />
            </IonButton>
          )}
        </ion-list-header>
        <ion-item>
          {training_records === 0 ? (
            <Locale
              en="No training record."
              zh_hk="未有訓練紀錄。"
              zh_cn="未有训练记录。"
            />
          ) : (
            <>
              <Locale
                en={`Finished ${training_records} trainings`}
                zh_hk={`已完成 ${training_records} 次訓練`}
                zh_cn={`已完成 ${training_records} 次训练`}
              />
            </>
          )}
        </ion-item>
        {/* TODO show patient's training record */}
        {role === 'clinician' ? (
          <IonItem url={trainProgressUrl({ service_user: service_user_id })}>
            <Locale en="Perform Training" zh_hk="進行訓練" zh_cn="进行训练" />
          </IonItem>
        ) : null}
      </ion-list>

      {/* 身体指标部分 */}
      <ion-list inset mode="ios" hidden={config.skip_vital_sign}>
        <ion-list-header>
          <Locale en="Vital Signs" zh_hk="身體指標" zh_cn="身体指标" />
          <IonButton
            color="primary"
            size="small"
            url={vitalSignHistoryUrl({ service_user: service_user_id })}
            disabled={count(proxy.vital_signs, { service_user_id }) === 0}
          >
            <Locale en="See all" zh_hk="查看全部" zh_cn="查看全部" />
          </IonButton>
        </ion-list-header>
        <ion-item>
          {count(proxy.vital_signs, { service_user_id }) === 0 ? (
            <Locale
              en="No vital sign records."
              zh_hk="未有身體指標紀錄。"
              zh_cn="未有身体指标记录。"
            />
          ) : (
            <>
              <Locale
                en={`Total ${count(proxy.vital_signs, { service_user_id })} vital sign records`}
                zh_hk={`共有 ${count(proxy.vital_signs, { service_user_id })} 組身體指標數據`}
                zh_cn={`共有 ${count(proxy.vital_signs, { service_user_id })} 组身体指标数据`}
              />
            </>
          )}
        </ion-item>
      </ion-list>

      {skip_patient_relative ? null : (
        <ion-list inset mode="ios">
          <ion-list-header>
            <Locale en="Relatives" zh_hk="親屬" zh_cn="亲属" />
            {!dev ? null : (
              <IonButton color="primary" size="small" url="#" disabled>
                <ion-icon name="add" slot="start"></ion-icon>
                <Locale en="Add" zh_hk="添加" zh_cn="添加" />
              </IonButton>
            )}
          </ion-list-header>
          {relatives.length === 0 ? (
            <ion-item>
              <Locale
                en="No relatives."
                zh_hk="未有親屬。"
                zh_cn="未有亲属。"
              />
            </ion-item>
          ) : null}
          {mapArray(relatives, relative => (
            <ion-item>
              <div class="relative-info">
                <ion-text color="primary">{relative.relationship}</ion-text>
                <div>{relative.fullname || relative.nickname}</div>
                <div>
                  <a href={`tel:${relative.tel}`}>
                    <ion-icon name="call" slot="start"></ion-icon>
                    <span>{formatTelWithRegion(relative.tel ?? '')}</span>
                  </a>
                </div>
                <div>
                  <a href={`mailto:${relative.email}`}>
                    <ion-icon name="mail" slot="start"></ion-icon>
                    <span>{relative.email}</span>
                  </a>
                </div>
              </div>
              <IonButton slot="end" hidden url="#">
                <Locale en="Edit" zh_hk="編輯" zh_cn="编辑" />
              </IonButton>
            </ion-item>
          ))}
        </ion-list>
      )}

      {role == 'patient' || role == 'general_public' ? (
        <>
          <h2 class="ion-margin-horizontal">
            <Locale
              en="Choose your language"
              zh_hk="選擇你的語言"
              zh_cn="选择你的语言"
            />
          </h2>
          <ion-list inset mode="ios">
            <LanguageRadioGroup />
          </ion-list>

          <div class="ion-padding-horizontal">
            <ion-button color="dark" href="/logout" fill="block">
              <Locale en="Logout" zh_hk="登出" zh_cn="登出" />
            </ion-button>
          </div>
        </>
      ) : null}
    </form>
  )
}

function InputField(
  attrs: {
    type: 'text' | 'number'
    label: LocaleVariants<string>
    value: string | number | null
    field: string
  },
  context: DynamicContext,
) {
  return (
    <ion-item>
      <ion-input
        label={Locale(attrs.label, context) + ': '}
        type={attrs.type}
        value={attrs.value}
        data-url={toRouteUrl(routes, '/app/profile/update/:field', {
          params: { field: attrs.field },
        })}
      ></ion-input>
    </ion-item>
  )
}

function SelectField(
  attrs: {
    label: LocaleVariants<string>
    value: string | number | null
    field: string
    options: { label: string | null; value: string }[]
  },
  context: DynamicContext,
) {
  return (
    <ion-item>
      <ion-select
        label={Locale(attrs.label, context) + ': '}
        value={attrs.value}
        data-url={toRouteUrl(routes, '/app/profile/update/:field', {
          params: { field: attrs.field },
        })}
      >
        {mapArray(attrs.options!, option => (
          <ion-select-option value={option.value}>
            {option.label}
          </ion-select-option>
        ))}
      </ion-select>
    </ion-item>
  )
}

function YesNoField(
  attrs: {
    label: LocaleVariants<string>
    value: boolean | null
    field: string
  },
  context: DynamicContext,
) {
  let value = attrs.value == null ? null : attrs.value ? 'yes' : 'no'
  return (
    <ion-item-group>
      <ion-item-divider class="ion-margin-top">
        <ion-label>{Locale(attrs.label, context)}</ion-label>
      </ion-item-divider>
      <ion-radio-group
        value={value}
        name={attrs.field}
        data-url={toRouteUrl(routes, '/app/profile/update/:field', {
          params: { field: attrs.field },
        })}
      >
        <ion-item>
          <ion-radio value="no">
            <Locale en="No" zh_hk="否" zh_cn="否" />
          </ion-radio>
        </ion-item>
        <ion-item>
          <ion-radio value="yes">
            <Locale en="Yes" zh_hk="是" zh_cn="是" />
          </ion-radio>
        </ion-item>
      </ion-radio-group>
    </ion-item-group>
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
            zh_hk={`治療師 #${clinician_id} 不存在。`}
            zh_cn={`治疗师 #${clinician_id} 不存在。`}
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
          <Locale en="Clinician" zh_hk="治療師" zh_cn="治疗师" /> •{' '}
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
            <Locale en="Organization" zh_hk="機構" zh_cn="机构" />
          </b>
          : {clinician.organization_name}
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

      <h2 class="ion-margin-horizontal">
        <Locale
          en="Choose your language"
          zh_hk="選擇你的語言"
          zh_cn="选择你的语言"
        />
      </h2>
      <ion-list inset mode="ios">
        <LanguageRadioGroup />
      </ion-list>

      <div class="ion-padding-horizontal">
        <ion-button color="dark" href="/logout" fill="block">
          <Locale en="Logout" zh_hk="登出" zh_cn="登出" />
        </ion-button>
      </div>
    </>
  )
}

function AdminProfile(
  attrs: {
    user_id: number
  },
  context: DynamicContext,
) {
  let { user_id } = attrs
  let user = proxy.user[user_id]
  if (!user) {
    return (
      <div>
        <p class="error">
          <Locale
            en={`User #${user_id} is not found.`}
            zh_hk={`用戶 #${user_id} 不存在。`}
            zh_cn={`用户 #${user_id} 不存在。`}
          />
        </p>
        <IonButton url="/logout">
          <Locale en="Switch Role" zh_hk="轉換角色" zh_cn="转换角色" />
        </IonButton>
      </div>
    )
  }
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
          <Locale en="Admin" zh_hk="管理員" zh_cn="管理员" /> • {user.id}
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
      </ion-list>

      <h2 class="ion-margin-horizontal">
        <Locale
          en="Choose your language"
          zh_hk="選擇你的語言"
          zh_cn="选择你的语言"
        />
      </h2>
      <ion-list inset mode="ios">
        <LanguageRadioGroup />
      </ion-list>

      <div class="ion-padding-horizontal">
        <ion-button color="dark" href="/logout" fill="block">
          <Locale en="Logout" zh_hk="登出" zh_cn="登出" />
        </ion-button>
      </div>
    </>
  )
}

function Main(attrs: {}, context: DynamicContext) {
  let auth = getAuthRows(context)
  if (!auth.user) {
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
  if (role == 'admin') {
    return <AdminProfile user_id={auth.user!.id!} />
  }
  let params = new URLSearchParams(context.routerMatch?.search)
  let service_user_id = +params.get('service_user')!
  if (service_user_id && role === 'clinician') {
    return <ServiceUserProfile service_user_id={service_user_id} />
  }
  if (service_user_id && role !== 'clinician') {
    return (
      <div>
        <p class="error">
          <Locale
            en="Only clinicians can view service user profiles."
            zh_hk="只有治療師可以查看服務使用者資料。"
            zh_cn="只有治疗师可以查看服务使用者资料。"
          />
        </p>
        <IonButton url="/logout">
          <Locale en="Switch Role" zh_hk="轉換角色" zh_cn="转换角色" />
        </IonButton>
      </div>
    )
  }
  if (auth.clinician) {
    return <ClinicianProfile clinician_id={auth.clinician.id!} />
  }
  if (auth.patient) {
    return <ServiceUserProfile service_user_id={auth.patient.id!} />
  }
  if (auth.general_public) {
    return <ServiceUserProfile service_user_id={auth.general_public.id!} />
  }
  return (
    <div>
      <p class="error">
        <Locale
          en="This is page is only for clinicians and service users."
          zh_hk="此頁只供治療師及服務使用者使用。"
          zh_cn="此页只供治疗师及服务使用者使用。"
        />
      </p>
      <IonButton url="/logout">
        <Locale en="Switch Role" zh_hk="轉換角色" zh_cn="转换角色" />
      </IonButton>
    </div>
  )
}

function Logout(attrs: {}, context: ExpressContext) {
  eraseAuthIdsFromCookie(context.res)
  // context.res.clearCookie('lang')
  return <Redirect href="/" />
}

// TODO implement permission checking for clinician and patient
function updateProfile(context: WsContext): ServerMessage {
  let auth = getAuthRows(context)
  let field = context.routerMatch?.params?.field
  let value = context.args?.[0]
  let service_user_id = +context.args?.[1]! || null

  function toString() {
    return (value as string) || null
  }

  function toNumber() {
    return +value! || null
  }

  function toBoolean() {
    if (value == 'yes') return true
    if (value == 'no') return false
    return null
  }

  let label: LocaleVariants<string>

  if (auth.general_public) {
    let user = auth.general_public.user!
    let service_user = auth.service_user!
    switch (field) {
      case 'nickname':
        user.nickname = toString()
        label = {
          en: 'nickname',
          zh_hk: '稱呼',
          zh_cn: '称呼',
        }
        break
      case 'gender':
        user.gender = toString() as 'male' | 'female' | 'non-binary'
        label = {
          en: 'gender',
          zh_hk: '性別',
          zh_cn: '性别',
        }
        break
      case 'birthday_year':
        service_user.birthday_year = toNumber()
        label = {
          en: 'birthday_year',
          zh_hk: '出生年份',
          zh_cn: '出生年份',
        }
        break
      case 'birthday_month':
        service_user.birthday_month = toNumber()
        label = {
          en: 'birthday_month',
          zh_hk: '出生月份',
          zh_cn: '出生月份',
        }
        break
      case 'birthday_day':
        service_user.birthday_day = toNumber()
        label = {
          en: 'birthday_day',
          zh_hk: '出生日期',
          zh_cn: '出生日期',
        }
        break
      case 'has_stroke':
        service_user.has_stroke = toBoolean()
        label = {
          en: 'stroke record',
          zh_hk: '中風記錄',
          zh_cn: '中风记录',
        }
        break
      case 'has_high_blood_pressure':
        service_user.has_high_blood_pressure = toBoolean()
        label = {
          en: 'high blood pressure record',
          zh_hk: '高血壓記錄',
          zh_cn: '高血压记录',
        }
        break
      case 'has_high_blood_sugar':
        service_user.has_high_blood_sugar = toBoolean()
        label = {
          en: 'high blood sugar record',
          zh_hk: '高血糖記錄',
          zh_cn: '高血糖记录',
        }
        break
      case 'has_high_blood_fat':
        service_user.has_high_blood_fat = toBoolean()
        label = {
          en: 'high blood fat record',
          zh_hk: '高血脂記錄',
          zh_cn: '高血脂记录',
        }
        break
      default:
        throw `not implemented: ${field}`
    }
    let labelText = Locale(label, context)
    let message = Locale(
      {
        en: `Updated ${labelText}`,
        zh_hk: `更新了${labelText}`,
        zh_cn: `已更新${labelText}`,
      },
      context,
    )
    return ['eval', `showToast(${JSON.stringify(message)},'info')`]
  }

  throw 'not implemented'
}

let routes = {
  '/app/profile': {
    resolve(context) {
      let params = new URLSearchParams(context.routerMatch?.search)
      let id = +params.get('id')!
      let t = id
        ? Locale(
            {
              en: 'Service User Profile',
              zh_hk: '服務使用者資料',
              zh_cn: '服务使用者资料',
            },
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
  '/app/profile/update/:field': wsRoute({
    description: 'update service user profile',
    api: updateProfile,
  }),
  '/logout': {
    title: apiEndpointTitle,
    description: 'logout user session',
    node: <Logout />,
    streaming: false,
  },
} satisfies Routes

export function profileUrl(query?: { service_user: number }) {
  return toRouteUrl(routes, '/app/profile', { query })
}

export default { routes }
