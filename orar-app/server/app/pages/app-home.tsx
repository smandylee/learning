import { loadClientPlugin } from '../../client-plugin.js'
import { title } from '../../config.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
// import { mapArray } from '../components/fragment.js'
// import { Link } from '../components/router.js'
import { Script } from '../components/script.js'
import Style from '../components/style.js'
// import { wsStatus } from '../components/ws-status.js'
import { prerender } from '../jsx/html.js'
import { o } from '../jsx/jsx.js'
import { PageRoute, Routes } from '../routes.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
// import { characters } from './app-character.js'

let pageTitle = 'Home'

let style = Style(/* css */ `
/* This explicit height is necessary when using ion-menu */
#main-content {
  height: 100%;
}

.up-wrapper {
  background-color: #eaddff; /* 紫色背景 */
  width: 90%; /* 宽度为屏幕宽度的40% */
  height: 50%; /* 高度为屏幕高度的70% */
  position: absolute; /* 绝对定位 */
  top: 30%; /* 从顶部开始，距离为屏幕高度的50% */
  left: 50%; /* 从左侧开始，距离为屏幕宽度的50% */
  transform: translate(-50%, -50%); /* 使.wrapper居中 */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px; /* 添加内边距以便卡片离.wrapper左右各20px */
}

.down-wrapper {
  background-color: #eaddff; /* 紫色背景 */
  width: 90%; /* 宽度为屏幕宽度的40% */
  height: 30%; /* 高度为屏幕高度的70% */
  position: absolute; /* 绝对定位 */
  top: 80%; /* 从顶部开始，距离为屏幕高度的50% */
  left: 50%; /* 从左侧开始，距离为屏幕宽度的50% */
  transform: translate(-50%, -50%); /* 使.wrapper居中 */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px; /* 添加内边距以便卡片离.wrapper左右各20px */
}

.stats-card {
  background-color: #ffffff;
  width: 90%;
  height: 30%;
  position: absolute;
  top: 35%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  border-radius: 20px;
}

.left-bar {
  background-color: #ffffff;
  width: 40%;
  height: 30%;
  position: absolute;
  top: 60%;
  left: 5%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  border-radius: 20px;
}

.right-bar {
  background-color: #ffffff;
  width: 40%;
  height: 30%;
  position: absolute;
  top: 60%;
  right: 5%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  border-radius: 20px;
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
    {script}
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
