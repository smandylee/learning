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

let page = (
  <>
    {style}
    <Header />
    <ion-content id="AppProfile" class="ion-padding" color="light">
      <Main />
    </ion-content>
    <Footer />
  </>
)

function Header(attrs: {}, context: DynamicContext) {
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
          {id ? `Patient Profile` : 'Profile'}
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
        <p class="error">Patient #{patient_id} is not found.</p>
        <BackToLink title="Patient List" href="/patient-list" />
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
          Edit
        </ion-button>
      </div>
      <ion-list inset mode="ios">
        <ion-list-header>Patient • {patient.code}</ion-list-header>
        <ion-item>
          <b>Name</b>: {user.last_name?.toUpperCase()} {user.first_name}
        </ion-item>
        <ion-item>
          <b>Gender</b>: {user.gender}
        </ion-item>
        <ion-item>
          <b>Birthday</b>: {patient.birthday_year}-{patient.birthday_month}-
          {patient.birthday_day}
        </ion-item>
        {address ? (
          <ion-item>
            <div>
              <b>Address</b>:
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
        <ion-list-header>Diagnosis Report</ion-list-header>
        {reports.length === 0 ? (
          <ion-item>No diagnosis report.</ion-item>
        ) : null}
        {mapArray(reports, report => (
          <Link tagName="ion-item" href="#">
            {report.diagnosis_time}
          </Link>
        ))}
        <Link
          tagName="ion-item"
          href={`/action-list?patient=${patient_id}&type=diagnose`}
        >
          Perform diagnosis
        </Link>
      </ion-list>
      <ion-list inset mode="ios">
        <ion-list-header>
          Relatives
          <ion-button color="primary" size="small">
            <ion-icon name="add" slot="start"></ion-icon>
            Add
          </ion-button>
        </ion-list-header>
        {relatives.length === 0 ? <ion-item>No relatives.</ion-item> : null}
        {mapArray(relatives, relative => (
          <ion-item>
            <div class="relative-info">
              <ion-text color="primary">{relative.relationship}</ion-text>
              <div>
                {relative.last_name}, {relative.first_name}
              </div>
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
              Edit
            </ion-button>
          </ion-item>
        ))}
      </ion-list>
      <div class="ion-padding-horizontal">
        <ion-button color="dark" href="/logout">
          Logout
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
        <p class="error">Clinician #{clinician_id} is not found.</p>
        <IonButton url="/">Switch Role</IonButton>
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
          Edit
        </ion-button>
      </div>
      <ion-list inset mode="ios">
        <ion-list-header>Clinician • {clinician.code}</ion-list-header>
        <ion-item>
          <b>Name</b>: {user.last_name?.toUpperCase()} {user.first_name}
        </ion-item>
        <ion-item>
          <b>Gender</b>: {user.gender}
        </ion-item>
        {address ? (
          <ion-item>
            <div class="ion-padding-vertical padding-half">
              <b>Address</b>:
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
          Logout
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
        <p class="error">This page is only available to logged in users.</p>
        <IonButton url="/">Login as Clinician or Patient</IonButton>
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
        <p class="error">Only clinicians can view patient profiles.</p>
        <IonButton url="/">Switch Role</IonButton>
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
      <p class="error">This is page is only for clinicians and patients.</p>
      <IonButton url="/">Switch Role</IonButton>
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
  context.res.clearCookie('lang')
  return <Redirect href="/" />
}

let routes = {
  '/app/profile': {
    resolve(context) {
      let params = new URLSearchParams(context.routerMatch?.search)
      let id = +params.get('id')!
      return {
        title: title(id ? `Patient Profile` : `Profile`),
        description: 'TODO',
        node: page,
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
