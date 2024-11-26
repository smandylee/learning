import { title } from '../../config.js'
import { Link } from '../components/router.js'
import { Script } from '../components/script.js'
import Style from '../components/style.js'
import { prerender } from '../jsx/html.js'
import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'

let pageTitle = 'Home'

let style = Style(/* css */ `

`)

let script = Script(/* javascript */ `

`)

let homePage = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Orar App</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <h1>Choose your role</h1>
      <ion-list>
        <Link tagName="ion-item" href="/app/clinician">
          Clinician
        </Link>
        <Link tagName="ion-item" href="/app/patient">
          Patient
        </Link>
      </ion-list>
    </ion-content>
    {script}
  </>
)

// pre-render into html to reduce time to first contentful paint (FCP)
homePage = prerender(homePage)

let routes = {
  '/': {
    title: title(pageTitle),
    description: 'Choose your role',
    node: homePage,
  },
} satisfies Routes

export default { routes }
