import { loadClientPlugin } from '../../client-plugin.js'
import { title } from '../../config.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { IonButton } from '../components/ion-button.js'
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

.list-right{
  position: absolute;
  right:0;  top: -5px;
}

.list-left{
  position: relative;
  left: 0;
  top: 0;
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

.seeall{
  position: absolute;
  right: 0;
  bottom: 210px;
}

ion-item{
  margin: 0.5rem 0;
}

ion-card-title{
  font-size: 1.5rem;
}

ion-card-subtitle{
  font-size: 9px;
}

ion-card{
  margin: 0.5rem 1rem;
  margin-bottom: 15px;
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

let highest_streak = '3 Days'
let next_session = '59min'

let homePage = (
  <>
    {style}
    <ion-content color="light">
      <ion-list inset class="ion-padding">
        <ion-label color="primary">
          <h2>Stats</h2>
        </ion-label>
        <IonButton class="list-right" fill="clear" url="/stats-detail">
          see more
        </IonButton>
        <ion-card color="light">
          <ion-card-content>
            <div>
              <canvas id="myChart"></canvas>
            </div>
            <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
            <script>
              {`var ctx = document.getElementById('myChart');
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: 'daily process',
      datasets: [{
        data: [12, 19, 3, 5, 2, 3],
        borderWidth: 1
      }]
    },
    options: {
      scales: {
        y: {
          beginAtZero: true
        }
      }
    }
  });`}
            </script>
          </ion-card-content>
        </ion-card>
        <div class="d-flex">
          <ion-card color="light">
            <ion-card-header align="center">
              <ion-card-title>{highest_streak}</ion-card-title>
              <ion-card-subtitle>Highest Streak</ion-card-subtitle>
            </ion-card-header>
          </ion-card>
          <ion-card color="light">
            <ion-card-header align="center">
              <ion-card-title>{next_session}</ion-card-title>
              <ion-card-subtitle>Next Session</ion-card-subtitle>
            </ion-card-header>
          </ion-card>
        </div>
        {/* <ion-text class="list-left">
          <h1>Stats</h1>
        </ion-text>
        <ion-fab slot="fixed" vertical="top" horizontal="end">
          <IonButton fill="clear" url="/stats-detail">
            see all
          </IonButton>
        </ion-fab> */}
        <ion-label color="primary" class="list-left">
          <h2>Bookings</h2>
        </ion-label>
        <IonButton fill="clear" url="/stats-detail" class="seeall">
          see all
        </IonButton>
        <ion-item color="light">xx</ion-item>
        <ion-item color="light">xx</ion-item>
        <ion-item color="light">xx</ion-item>
        <ion-item color="light">xx</ion-item>
      </ion-list>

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
