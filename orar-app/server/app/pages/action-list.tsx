import { o } from '../jsx/jsx.js'
import { filter } from 'better-sqlite3-proxy'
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
import { getAuthUser } from '../auth/user.js'
import { Action, proxy } from '../../../db/proxy.js'
import { BackToLink } from '../components/back-to-link.js'
import { IonButton } from '../components/ion-button.js'
import { db } from '../../../db/db.js'
import { DetectionType } from './detection.js'

let pageTitle = 'Action List'
let addPageTitle = 'Add Action List'

let style = Style(/* css */ `
#ActionList ion-badge {

}
.action--labels {
  display: flex;
  gap: 0.25rem;
  padding-bottom: 0.25rem;
}
`)

let page = (
  <>
    {style}
    <Header />
    <ion-content id="ActionList" class="ion-padding">
      <Main />
    </ion-content>
  </>
)

function Header(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let type = params.get('type') as 'diagnose' | 'train'
  let patient_id = +params.get('patient')!
  return (
    <ion-header>
      <ion-toolbar>
        <IonBackButton
          href={`/app/profile?id=${patient_id}`}
          backText="Patient"
        />
        <ion-title role="heading" aria-level="1">
          {type === 'diagnose' ? 'Diagnosis' : 'Training'}
        </ion-title>
      </ion-toolbar>
    </ion-header>
  )
}

let select_last_perform = db
  .prepare<
    {
      action_id: number
      patient_id: number
      is_diagnosis: number
      is_training: number
    },
    number
  >(
    /* sql */ `
select id
from action_perform
where action_id = :action_id
  and patient_id = :patient_id
  and is_diagnosis = :is_diagnosis
  and is_training = :is_training
order by submit_time desc
limit 1
`,
  )
  .pluck()

function Main(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  let params = new URLSearchParams(context.routerMatch?.search)
  let patient_id = +params.get('patient')!
  let type = params.get('type') as DetectionType
  let patient = proxy.patient[patient_id]
  if (!patient) {
    return (
      <div>
        <p class="error">Patient not found.</p>
        <BackToLink title="Patient List" href="/patient-list" />
      </div>
    )
  }
  let query: Partial<Action> = {}
  if (type === 'diagnose') query.is_diagnosis = true
  if (type === 'training') query.is_training = true
  let actions = filter(proxy.action, query)
  return (
    <>
      <ion-list>
        <ion-list-header>Actions</ion-list-header>
        {mapArray(actions, action => {
          let filter =
            type === 'diagnose'
              ? {
                  action_id: action.id!,
                  patient_id,
                  is_diagnosis: 1,
                  is_training: 0,
                }
              : {
                  action_id: action.id!,
                  patient_id,
                  is_diagnosis: 0,
                  is_training: 1,
                }
          let last_perform_id = select_last_perform.get(filter)
          let last_perform = last_perform_id
            ? proxy.action_perform[last_perform_id]
            : null
          return (
            <ion-card>
              <ion-card-header>
                <ion-card-title class="d-flex">
                  <span class="flex-grow" style="flex-shrink: 0">
                    {action.name}
                  </span>
                  <div>
                    {last_perform ? (
                      <ion-badge color="success" fill="outline">
                        Last score: {last_perform.score}
                      </ion-badge>
                    ) : (
                      <ion-badge color="dark" fill="outline">
                        Not performed
                      </ion-badge>
                    )}
                  </div>
                </ion-card-title>
              </ion-card-header>
              <ion-card-content>
                <div class="action--labels">
                  {action.is_oral_motor ? (
                    <ion-badge color="light">oral motor</ion-badge>
                  ) : null}
                  {action.is_tongue ? (
                    <ion-badge color="light">tongue</ion-badge>
                  ) : null}
                  {action.is_speech ? (
                    <ion-badge color="light">speech</ion-badge>
                  ) : null}
                </div>
                <p>{action.desc}</p>
                <Link
                  fill="block"
                  class="ion-margin-top"
                  color="primary"
                  href={`/detection?patient=${patient_id}&type=${type}&action=${action.id}`}
                  tagName="ion-button"
                  shape="round"
                >
                  <ion-icon name="play-outline" slot="start" />
                  Perform Now
                </Link>
              </ion-card-content>
            </ion-card>
          )
        })}
      </ion-list>
    </>
  )
}

let addPage = (
  <>
    {Style(/* css */ `
#AddActionList .hint {
  margin-inline-start: 1rem;
  margin-block: 0.25rem;
}
`)}
    <ion-header>
      <ion-toolbar>
        <IonBackButton href="/action-list" backText={pageTitle} />
        <ion-title role="heading" aria-level="1">
          {addPageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="AddActionList" class="ion-padding">
      <form
        method="POST"
        action="/action-list/add/submit"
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
    return <Redirect href={`/action-list/result?id=${id}`} />
  } catch (error) {
    throwIfInAPI(error, '#add-message', context)
    return (
      <Redirect
        href={
          '/action-list/result?' + new URLSearchParams({ error: String(error) })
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
          <IonBackButton href="/action-list/add" backText="Form" />
          <ion-title role="heading" aria-level="1">
            Submitted {pageTitle}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddActionList" class="ion-padding">
        {error ? (
          renderError(error, context)
        ) : (
          <>
            <p>Your submission is received (#{id}).</p>
            <Link href="/action-list" tagName="ion-button">
              Back to {pageTitle}
            </Link>
          </>
        )}
      </ion-content>
    </>
  )
}

let routes = {
  '/action-list': {
    title: title(pageTitle),
    description: 'TODO',
    node: page,
  },
  '/action-list/add': {
    title: title(addPageTitle),
    description: 'TODO',
    node: <AddPage />,
    streaming: false,
  },
  '/action-list/add/submit': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <Submit />,
    streaming: false,
  },
  '/action-list/result': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <SubmitResult />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
