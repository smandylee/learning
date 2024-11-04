import { loadClientPlugin } from '../../client-plugin.js'
import { title } from '../../config.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { mapArray } from '../components/fragment.js'
import { Link } from '../components/router.js'
import { Script } from '../components/script.js'
import Style from '../components/style.js'
import { wsStatus } from '../components/ws-status.js'
import { prerender } from '../jsx/html.js'
import { o } from '../jsx/jsx.js'
import { PageRoute, Routes } from '../routes.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { characters } from './app-character.js'

let pageTitle = 'Home'

let style = Style(/* css */ `
/* This explicit height is necessary when using ion-menu */
#main-content {
  height: 100%;
}
`)

let script = Script(/* javascript */ `
function selectMenu(event, flag) {
  let item = event.currentTarget
  showToast('Selected ' + item.textContent)
  if (flag == 'close') {
    let menu = item.closest('ion-menu')
    menu.close()
  }
}
`)

let homePage = (
  <>
    {style}
    <body>
      <ion-header>
        <ion-toolbar>
          <ion-title>9:30</ion-title>
          <ion-buttons slot="end">
            <ion-button>see more</ion-button>
          </ion-buttons>
        </ion-toolbar>
      </ion-header>

      <ion-content>
        <div class="stats">
          <ion-card>
            <ion-card-header>
              <ion-card-title>Stats</ion-card-title>
            </ion-card-header>
            <ion-card-content>
              <ion-list>
                <ion-item>Daily Progress</ion-item>
                <ion-item>Next Session</ion-item>
                <ion-item>Highest Streak</ion-item>
                <ion-item>3 days</ion-item>
                <ion-item>59min</ion-item>
                <ion-item>
                  <ion-button expand="block">see all</ion-button>
                </ion-item>
              </ion-list>
            </ion-card-content>
          </ion-card>
        </div>
        <div class="bookings">
          <ion-button expand="block">Inquire</ion-button>
          <ion-button expand="block">Profile</ion-button>
        </div>
      </ion-content>

      <script src="https://cdn.jsdelivr.net/npm/@ionic/core/dist/ionic.js"></script>
    </body>
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('Home')}
    </ion-footer>
    {fitIonFooter}
  </>
)

// pre-render into html to reduce time to first contentful paint (FCP)
homePage = prerender(homePage)

let homeRoute: PageRoute = {
  title: title(pageTitle),
  description:
    'List of fictional characters commonly used as placeholders in discussion about cryptographic systems and protocols.',
  menuText: 'Ionic App',
  menuFullNavigate: true,
  node: homePage,
}

let routes = {
  '/': homeRoute,
  '/app/home': homeRoute,
} satisfies Routes

export default { routes }
