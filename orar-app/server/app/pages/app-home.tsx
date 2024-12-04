import { title } from '../../config.js'
import { env } from '../../env.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { mapArray } from '../components/fragment.js'
import { IonButton } from '../components/ion-button.js'
import { Locale } from '../components/locale.js'
import { Script } from '../components/script.js'
import Style from '../components/style.js'
import { Context } from '../context.js'
import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import Home from './home.js'

let sz = env.MODE === 'SZ-demo'

let style = Style(/* css */ `
/* This explicit height is necessary when using ion-menu */
#main-content {
  height: 100%;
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

/* TODO don't use absolute position for the see-all buttons */
h2 {
  display: flex;
  align-items: center;
}
h2 span {
}
h2 .see-all {
  position: absolute;
  right: 0;
}

ion-item {
  margin: 0.5rem 0;
}

ion-card-title {
  font-size: 1.5rem;
}

ion-card-subtitle {
  font-size: 1.2rem;
}

.card-row ion-card {
  margin: 0.25rem;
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

// let highest_streak = '3 Days'
// let next_session = '59min'

function HomePage(attrs: { title: string }, context: Context) {
  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar color="primary">
          <ion-title role="heading" aria-level="1">
            <Locale en="Orar App" zh_hk="口復易" zh_cn="口复易" /> -{' '}
            {attrs.title}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content color="light">
        <ion-list inset class="ion-padding">
          <h2>
            <span>
              <Locale en="Stats" zh_hk="統計" zh_cn="统计" />
            </span>
            {sz ? null : (
              <IonButton
                class="see-all"
                fill="clear"
                url="/stats-detail"
                disabled
              >
                <Locale en="See more" zh_hk="查看更多" zh_cn="查看更多" />
              </IonButton>
            )}
          </h2>
          <ion-card color="light">
            <ion-card-content>
              <div>
                <canvas id="myChart"></canvas>
              </div>
              <script src="/npm/chart.js/dist/chart.umd.js"></script>
              <script>
                {
                  /* javascript */ `var ctx = document.getElementById('myChart');
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['11-20', '11-21', '11-22', '11-23', '11-24', '11-25'],
      datasets: [{
        label: '${Locale({ en: 'Daily Process', zh_hk: '每日進度', zh_cn: '每日进度' }, context)}',
        data: [5,6.5,6,6.5,7,8],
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
  });`
                }
              </script>
            </ion-card-content>
          </ion-card>
          <div class="d-flex card-row">
            <ion-card color="light">
              <ion-card-header align="center">
                <ion-card-title>
                  <Locale en="3 Days" zh_hk="三天" zh_cn="三天" />
                </ion-card-title>
                <ion-card-subtitle>
                  <Locale
                    en="Highest Streak"
                    zh_hk="最高連續紀錄"
                    zh_cn="最高连续记录"
                  />
                </ion-card-subtitle>
              </ion-card-header>
            </ion-card>
            <ion-card color="light">
              <ion-card-header align="center">
                <ion-card-title>
                  <Locale en="59 min" zh_hk="59分鐘" zh_cn="59分钟" />
                </ion-card-title>
                <ion-card-subtitle>
                  <Locale
                    en="Next Training"
                    zh_hk="下次練習"
                    zh_cn="下次练习"
                  />
                </ion-card-subtitle>
              </ion-card-header>
            </ion-card>
          </div>
          {env.MODE === 'SZ-demo' ? null : (
            <>
              <h2>
                <span>
                  <Locale en="Appointments" zh_hk="預約" zh_cn="预约" />
                </span>
                <IonButton
                  fill="clear"
                  url="/booking-list"
                  class="see-all"
                  disabled
                >
                  <Locale en="See all" zh_hk="查看全部" zh_cn="查看全部" />
                </IonButton>
              </h2>
              {mapArray([10, 17, 24, 31], date => (
                <ion-item color="light">
                  2024-12-{date} 10:00{' '}
                  <Locale en="Follow-up" zh_hk="覆診" zh_cn="复诊" />
                </ion-item>
              ))}
            </>
          )}
        </ion-list>

        <ion-fab vertical="bottom" horizontal="end" hidden>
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
}

let routes = {
  '/app/home': {
    resolve(context) {
      let t = Locale({ en: 'Home', zh_hk: '主頁', zh_cn: '主页' }, context)
      return {
        title: title(t),
        description: 'home page with stats and appointments',
        node: <HomePage title={t} />,
      }
    },
  },
} satisfies Routes

export default { routes }
