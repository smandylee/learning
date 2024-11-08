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
import { getAuthUser } from '../auth/user.js'
import { IonButton } from '../components/ion-button.js'

let pageTitle = 'Booking'
let addPageTitle = 'Add Booking List'

let style = Style(/* css */ `
#BookingList {

}
ion-col ion-button{
  width: 2px !important;
  height: 2px !important;
  display: flex;
}
ion-segment-button{
  min-weight: 10px;
}

ion-item{
  margin: 0.5rem 0;
  max-height: calc(200% - 1rem);
}

IonButton{
  margin-left:auto;
}


`)

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <IonBackButton href="/app/home" backText="Home" color="light" />
        <ion-title role="heading" aria-level="1">
          {pageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content color="light">
      <ion-list inset class="ion-padding">
        <ion-grid>
          <ion-row>
            <ion-col>
              <ion-button class="square" fill="outline" size="small">
                <ion-icon
                  slot="start"
                  name="funnel-outline"
                  size="small"
                ></ion-icon>
              </ion-button>
            </ion-col>
            <ion-col size="auto">
              <ion-segment value="daily">
                <ion-segment-button value="daily">
                  <ion-label>Upcoming</ion-label>
                </ion-segment-button>
                <ion-segment-button value="weekly">
                  <ion-label>Completed</ion-label>
                </ion-segment-button>
              </ion-segment>
            </ion-col>
            <ion-col>
              <ion-button fill="outline" size="small">
                <ion-icon
                  slot="start"
                  name="filter-outline"
                  size="small"
                ></ion-icon>
              </ion-button>
            </ion-col>
          </ion-row>
        </ion-grid>
        <ion-item color="light" button="true" href="/booking-detail">
          {/* <IonButton url="/booking-detail">
            <ion-icon slot="icon-only" name="arrow-forward-outline"></ion-icon>
          </IonButton> */}
        </ion-item>
        <ion-item color="light"></ion-item>
        <ion-item color="light"></ion-item>
        <ion-item color="light"></ion-item>
        <ion-item color="light"></ion-item>
        <ion-item color="light"></ion-item>
        <ion-item color="light"></ion-item>
        <ion-item color="light"></ion-item>
        <ion-item color="light"></ion-item>
      </ion-list>
      <ion-fab vertical="bottom" horizontal="end">
        <ion-fab-button>
          <ion-icon name="mail"></ion-icon>
        </ion-fab-button>
      </ion-fab>
    </ion-content>
  </>
)

let items = [
  { title: 'Android', slug: 'md' },
  { title: 'iOS', slug: 'ios' },
]

function Main(attrs: {}, context: Context) {
  let user = getAuthUser(context)
  return (
    <>
      <ion-list>
        {mapArray(items, item => (
          <ion-item>
            {item.title} ({item.slug})
          </ion-item>
        ))}
      </ion-list>
      {user ? (
        <Link href="/booking-list/add" tagName="ion-button">
          {addPageTitle}
        </Link>
      ) : (
        <p>
          You can add Booking List after <Link href="/register">register</Link>.
        </p>
      )}
    </>
  )
}

let addPage = (
  <>
    {Style(/* css */ `
#AddBookingList .hint {
  margin-inline-start: 1rem;
  margin-block: 0.25rem;
}
`)}
    <ion-header>
      <ion-toolbar>
        <IonBackButton href="/booking-list" backText={pageTitle} />
        <ion-title role="heading" aria-level="1">
          {addPageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="AddBookingList" class="ion-padding">
      <form
        method="POST"
        action="/booking-list/add/submit"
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
    return <Redirect href={`/booking-list/result?id=${id}`} />
  } catch (error) {
    throwIfInAPI(error, '#add-message', context)
    return (
      <Redirect
        href={
          '/booking-list/result?' +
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
          <IonBackButton href="/booking-list/add" backText="Form" />
          <ion-title role="heading" aria-level="1">
            Submitted {pageTitle}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddBookingList" class="ion-padding">
        {error ? (
          renderError(error, context)
        ) : (
          <>
            <p>Your submission is received (#{id}).</p>
            <Link href="/booking-list" tagName="ion-button">
              Back to {pageTitle}
            </Link>
          </>
        )}
      </ion-content>
    </>
  )
}

let routes = {
  '/booking-list': {
    title: title(pageTitle),
    description: 'TODO',
    node: page,
  },
  '/booking-list/add': {
    title: title(addPageTitle),
    description: 'TODO',
    node: <AddPage />,
    streaming: false,
  },
  '/booking-list/add/submit': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <Submit />,
    streaming: false,
  },
  '/booking-list/result': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <SubmitResult />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
