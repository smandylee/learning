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
import { getAuthRows } from '../auth/user.js'
import { IonButton } from '../components/ion-button.js'

let pageTitle = 'Booking Details'
let addPageTitle = 'Add Booking Detail'

let style = Style(/* css */ `
#BookingDetail {

}
ion-card{
  width: 100%;
  margin-left: 0 ;
  margin-top: 2px;
  margin-bottom: 0;
}
ion-col ion-card{
  background-color: #eaddff;
  
}
ion-card-content{
  margin-top:-15px;
  
}
ion-avatar {
  --border-radius: 20px;
}
.list-right{
  position: absolute;
  right:-10px;
  top: -10px;
}
.week{
  padding: 0.5rem -1rem;
  font-size: 0.9rem;
}
.date{
  padding: 0.5rem 3.5px;
  margin-top: -0.5rem;
}
.block {
  width: 100%;
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
}

ion-modal {
  --height: auto;
}

.input-area{
  height:150px;
}
`)

let booking = {
  date: '2024-11-8T15:54:54',
}

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar>
        <IonBackButton href="/booking-list" backText="Booking" />
        <ion-title role="heading" aria-level="1">
          {pageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content color="light">
      <ion-list inset class="ion-padding" align="center">
        <ion-label color="primary">
          <h3>Assigned Clinician</h3>
        </ion-label>
        <ion-card>
          <ion-card-header>
            <ion-card-title align="start" color="primary">
              Helena Wong
            </ion-card-title>
            <ion-card-subtitle color="light" align="start">
              ID:AX342P
            </ion-card-subtitle>
          </ion-card-header>
          <ion-card-content align="start">
            <p>+852 54266263</p>
            <p>helena.wong@orar.net</p>
            <ion-fab slot="fixed" vertical="center" horizontal="end">
              <ion-avatar>
                <img
                  alt="Silhouette of a person's head"
                  src="https://ionicframework.com/docs/img/demos/avatar.svg"
                />
              </ion-avatar>
            </ion-fab>
          </ion-card-content>
        </ion-card>
      </ion-list>

      <ion-list inset class="ion-padding">
        <ion-label color="primary" slot="start" align="center">
          <h3>Monday, 23rd August 2024</h3>
          <h3>02:00 PM - 03:00 PM</h3>
        </ion-label>
        <ion-button id="open-modal" expand="block" fill="outline">
          Calendar
        </ion-button>
        <ion-modal trigger="open-modal">
          <div class="block">
            <ion-datetime value={booking.date}>
              <span slot="title">Select Date</span>
            </ion-datetime>
            <script>{`
  var datetime = document.querySelector('ion-datetime');
  datetime.formatOptions = {
    time: { hour: '2-digit', minute: '2-digit' },
    date: { day: '2-digit', month: 'long' },
  };
`}</script>
          </div>
        </ion-modal>
        <script>
          {`  var modal = document.querySelector('ion-modal');

  modal.initialBreakpoint = 1;
  modal.breakpoints = [0, 1];`}
        </script>
      </ion-list>
      <ion-list inset class="ion-padding">
        <ion-textarea class="input-area" placeholder="Notes"></ion-textarea>
      </ion-list>
      <ion-fab horizontal="end">
        <ion-button shape="round">update</ion-button>
      </ion-fab>
    </ion-content>
  </>
)

let items = [
  { title: 'Android', slug: 'md' },
  { title: 'iOS', slug: 'ios' },
]

function Main(attrs: {}, context: Context) {
  let auth = getAuthRows(context)
  let user = auth.user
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
        <Link href="/booking-detail/add" tagName="ion-button">
          {addPageTitle}
        </Link>
      ) : (
        <p>
          You can add Booking Detail after{' '}
          <Link href="/register">register</Link>.
        </p>
      )}
    </>
  )
}

let addPage = (
  <>
    {Style(/* css */ `
#AddBookingDetail .hint {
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
    <ion-content id="AddBookingDetail" class="ion-padding">
      <form
        method="POST"
        action="/booking-detail/add/submit"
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
  let auth = getAuthRows(context)
  if (!auth.user) return <Redirect href="/login" />
  return addPage
}

let submitParser = object({
  title: string({ minLength: 3, maxLength: 50 }),
  slug: string({ match: /^[\w-]{1,32}$/ }),
})

function Submit(attrs: {}, context: DynamicContext) {
  try {
    let auth = getAuthRows(context)
    if (!auth.user) throw 'You must be logged in to submit ' + pageTitle
    let body = getContextFormBody(context)
    let input = submitParser.parse(body)
    let id = items.push({
      title: input.title,
      slug: input.slug,
    })
    return <Redirect href={`/booking-detail/result?id=${id}`} />
  } catch (error) {
    throwIfInAPI(error, '#add-message', context)
    return (
      <Redirect
        href={
          '/booking-detail/result?' +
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
          <IonBackButton href="/booking-list" backText="Form" />
          <ion-title role="heading" aria-level="1">
            Submitted {pageTitle}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddBookingDetail" class="ion-padding">
        {error ? (
          renderError(error, context)
        ) : (
          <>
            <p>Your submission is received (#{id}).</p>
            <Link href="/booking-detail" tagName="ion-button">
              Back to {pageTitle}
            </Link>
          </>
        )}
      </ion-content>
    </>
  )
}

let routes = {
  '/booking-detail': {
    title: title(pageTitle),
    description: 'TODO',
    node: page,
  },
  '/booking-detail/add': {
    title: title(addPageTitle),
    description: 'TODO',
    node: <AddPage />,
    streaming: false,
  },
  '/booking-detail/add/submit': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <Submit />,
    streaming: false,
  },
  '/booking-detail/result': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <SubmitResult />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
