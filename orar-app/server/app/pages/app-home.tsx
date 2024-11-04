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
    <ion-content>
      <div class="up-wrapper">
        <div class="top-left">Stats</div>
        <ion-button fill="clear" color="primary">
          See more
        </ion-button>
        <div class="stats-card"></div>
        <div class="left-bar"></div>
        <div class="right-bar"></div>
      </div>
      <ion-label color="#eaddff" position="fixed"></ion-label>
    </ion-content>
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
