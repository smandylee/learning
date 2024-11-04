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

.top-left {
  font-size: 20px;
  position: absolute;
  top: 10px;
  left: 10px;
  color: #6c13fc;
}

.top-right {
  font-size: 15px;
  position: absolute;
  top: 15px;
  right: 15px;
  color: #6c13fc;
}

.stats-card {
  background-color: #eaddff;
  width: 40%;
  height: 30%;
  position: absolute;
  top: 30%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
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
    <style></style>
    <ion-content>
      <div class="up-wrapper">
        <ion_title
          color="primary"
          style="position: absolute; top: 10px; left:10px;"
        >
          Stats
        </ion_title>
        <ion-button
          fill="clear"
          style="position:absolute; top: -10px; right:5px;"
        >
          see all
        </ion-button>
        <div class="stats-card"></div>
        <div class="left-bar"></div>
        <div class="right-bar"></div>
      </div>
      <div class="down-wrapper">
        <ion-text>
          <h1>Bookings</h1>
        </ion-text>
        <ion-button
          fill="clear"
          style="position:absolute; top: -10px; right:5px;"
        >
          see all
        </ion-button>
      </div>
      <ion-fab vertical="bottom" horizontal="end">
        <ion-fab-button>
          <ion-icon name="mail"></ion-icon>
        </ion-fab-button>
      </ion-fab>
    </ion-content>

    <ion-footer>
      {appIonTabBar}
      {selectIonTab('home')}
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
