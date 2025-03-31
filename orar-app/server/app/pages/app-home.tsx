import { HOUR, MINUTE, SECOND } from '@beenotung/tslib/time.js'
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
import { db } from '../../../db/db.js'
import { getAuthUser, getAuthUserRole } from '../auth/user.js'
import { get_date_start_time } from './action-list.js'
import { Chart, ChartScript } from '../components/chart.js'
import { TimezoneDate } from 'timezone-date.ts'
import { average } from '@beenotung/tslib/array.js'

let sz = env.MODE === 'SZ-demo'
let dev = env.MODE === 'dev'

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

function formatDuration(duration: number) {
  if (duration < MINUTE) {
    let value = Math.round(duration / SECOND)
    return (
      <Locale en={value + 'sec'} zh_hk={value + '秒'} zh_cn={value + '秒'} />
    )
  }
  if (duration < HOUR) {
    let value = Math.floor(duration / MINUTE)
    return (
      <Locale
        en={value + 'min'}
        zh_hk={value + '分鐘'}
        zh_cn={value + '分钟'}
      />
    )
  }
  let value = Math.floor(duration / HOUR)
  return (
    <Locale en={value + 'hr'} zh_hk={value + '小時'} zh_cn={value + '小时'} />
  )
}

let select_training_score = db.prepare<
  { patient_id: number },
  { submit_time: number; score: number; action_id: number }
>(/* sql */ `
select
  submit_time
, (score - action.min_score) / (action.max_score - action.min_score) as score
, action_id
from action_perform
inner join action on action.id = action_perform.action_id
where patient_id = :patient_id
  and action_perform.is_training = 1
order by submit_time asc
`)

let select_today_first_train = db.prepare<
  { patient_id: number; date_start_time: number },
  { submit_time: number; duration: number }
>(/* sql */ `
select
  submit_time
, duration
from action_perform
where patient_id = :patient_id
  and is_training = 1
  and submit_time >= :date_start_time
order by submit_time asc
limit 1
`)

let select_today_last_train = db.prepare<
  { patient_id: number; date_start_time: number },
  { submit_time: number }
>(/* sql */ `
select
  submit_time
from action_perform
where patient_id = :patient_id
  and is_training = 1
  and submit_time >= :date_start_time
order by submit_time desc
limit 1
`)

function HomePage(attrs: { title: string }, context: Context) {
  let user = getAuthUser(context)
  let patient_id = user?.id!
  let role = getAuthUserRole(context)
  let isPatient = role === 'patient'

  // get stats data on training score
  let rows = select_training_score.all({
    patient_id,
  })
  type Score = { date: string; values: number[]; time: number }
  let scores: Score[] = []
  for (let row of rows) {
    let date = new TimezoneDate(row.submit_time)
    date.timezone = +8
    let y = date.getFullYear()
    let m = date.getMonth() + 1
    let d = date.getDate()
    let dateStr = `${m}-${d}`

    let score = scores.find(score => score.date == dateStr)
    if (score) {
      score.values.push(row.score)
    } else {
      scores.push({
        date: dateStr,
        values: [row.score],
        time: row.submit_time,
      })
    }
  }
  scores.sort((a, b) => a.time - b.time)
  let score_labels = scores.map(score => score.date)
  let score_values = scores.map(score => average(score.values) * 100)

  // calculate highest streak
  let highest_streak = <Locale en="3 Days" zh_hk="三天" zh_cn="三天" />

  // calculate today's duration
  let date_start_time = get_date_start_time()
  let first_train = select_today_first_train.get({
    patient_id,
    date_start_time,
  })
  let last_train = select_today_last_train.get({
    patient_id,
    date_start_time,
  })
  let today_duration =
    last_train?.submit_time! -
    first_train?.submit_time! +
    first_train?.duration!
  let today_duration_str = today_duration ? (
    formatDuration(today_duration)
  ) : (
    <Locale en="Not started" zh_hk="未開始" zh_cn="未开始" />
  )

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
              <IonButton class="see-all" fill="clear" url="/stats-detail">
                <Locale en="See more" zh_hk="查看更多" zh_cn="查看更多" />
              </IonButton>
            )}
          </h2>
          <ion-card color="light">
            <ion-card-content>
              {score_values.length === 0 ? (
                <p>
                  <Locale
                    en="No training data yet"
                    zh_hk="暫無訓練數據"
                    zh_cn="暂无训练数据"
                  />
                </p>
              ) : (
                <>
                  <div>
                    {ChartScript}
                    <Chart
                      canvas_id="statsChart"
                      datasets={[
                        {
                          label: Locale(
                            {
                              en: 'Daily Process',
                              zh_hk: '每日進度',
                              zh_cn: '每日进度',
                            },
                            context,
                          ),
                          data: score_values,
                        },
                      ]}
                      data_labels={score_labels}
                    />
                  </div>
                </>
              )}
            </ion-card-content>
          </ion-card>
          <div class="d-flex card-row">
            <ion-card color="light" class="flex-grow">
              <ion-card-header align="center">
                <ion-card-title>{highest_streak}</ion-card-title>
                <ion-card-subtitle>
                  <Locale
                    en="Highest Streak"
                    zh_hk="最高連續紀錄"
                    zh_cn="最高连续记录"
                  />
                </ion-card-subtitle>
              </ion-card-header>
            </ion-card>
            <ion-card color="light" class="flex-grow">
              <ion-card-header align="center">
                <ion-card-title>{today_duration_str}</ion-card-title>
                <ion-card-subtitle>
                  <Locale
                    en="Today's Practice Time"
                    zh_hk="今日練習"
                    zh_cn="今日练习"
                  />
                </ion-card-subtitle>
              </ion-card-header>
            </ion-card>
          </div>
          {sz || isPatient ? null : (
            <>
              <h2>
                <span>
                  <Locale en="Appointments" zh_hk="預約" zh_cn="预约" />
                </span>
                {dev ? (
                  <IonButton fill="clear" url="/booking-list" class="see-all">
                    <Locale en="See all" zh_hk="查看全部" zh_cn="查看全部" />
                  </IonButton>
                ) : null}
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
