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
import { DAY } from '@beenotung/tslib/time.js'
import { filter } from 'better-sqlite3-proxy'
import { proxy } from '../../../db/proxy.js'
import { Link } from '../components/router.js'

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

// 修改每日训练次数统计查询，添加按动作分组的临时表查询
let select_daily_train_count = db.prepare<
  { patient_id: number },
  { train_date: number; count: number }
>(/* sql */ `
WITH ActionCounts AS (
  SELECT 
    (submit_time - submit_time % 86400000) as train_date,
    action_id,
    COUNT(*) as action_count
  FROM action_perform
  WHERE patient_id = :patient_id
    AND is_training = 1
  GROUP BY train_date, action_id
),
TrainingPlans AS (
  SELECT
    action_id,
    times_per_day
  FROM training_plan
  WHERE patient_id = :patient_id
),
LimitedCounts AS (
  SELECT
    a.train_date,
    a.action_id,
    CASE 
      WHEN a.action_count > tp.times_per_day THEN tp.times_per_day
      ELSE a.action_count
    END as limited_count
  FROM ActionCounts a
  JOIN TrainingPlans tp ON a.action_id = tp.action_id
)
SELECT 
  train_date,
  SUM(limited_count) as count
FROM LimitedCounts
GROUP BY train_date
ORDER BY train_date ASC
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

// 查询指定周内每个动作的训练次数，限制最大计数为训练计划次数
let count_weekly_action_performs = db.prepare<
  {
    patient_id: number
    start_time: number
    end_time: number
  },
  {
    action_id: number
    week_start: number
    perform_count: number
    required_count: number
  }
>(/* sql */ `
WITH ActionCounts AS (
  SELECT 
    action_id,
    (submit_time - submit_time % (86400000 * 7)) as week_start,
    COUNT(*) as count
  FROM action_perform
  WHERE patient_id = :patient_id
    AND is_training = 1
    AND submit_time >= :start_time
    AND submit_time <= :end_time
  GROUP BY action_id, week_start
),
WeeklyRequirements AS (
  SELECT
    action_id,
    (times_per_day * days_per_week) as weekly_required
  FROM training_plan
  WHERE patient_id = :patient_id
)
SELECT 
  a.action_id,
  a.week_start,
  CASE 
    WHEN a.count > wr.weekly_required THEN wr.weekly_required
    ELSE a.count
  END as perform_count,
  wr.weekly_required as required_count
FROM ActionCounts a
JOIN WeeklyRequirements wr ON a.action_id = wr.action_id
ORDER BY a.week_start DESC
`)

// 查询今日所有动作的训练计划和已完成次数（修改为限制最大计数为目标次数）
let select_today_training_completion = db.prepare<
  {
    patient_id: number
    date_start_time: number
  },
  {
    action_id: number
    actual_count: number
    required_count: number
  }
>(/* sql */ `
WITH ActionCounts AS (
  SELECT
    action_id,
    COUNT(*) as full_count
  FROM action_perform
  WHERE patient_id = :patient_id
    AND is_training = 1
    AND submit_time >= :date_start_time
  GROUP BY action_id
)
SELECT
  tp.action_id,
  CASE 
    WHEN ac.full_count > tp.times_per_day THEN tp.times_per_day
    ELSE ac.full_count
  END as actual_count,
  tp.times_per_day as required_count
FROM training_plan tp
LEFT JOIN ActionCounts ac ON tp.action_id = ac.action_id
WHERE tp.patient_id = :patient_id
`)

// 计算病人达标周数
function calculateComplianceWeeks(patient_id: number): number {
  // 获取所有训练计划
  let training_plans = filter(proxy.training_plan, { patient_id })
  if (!training_plans || training_plans.length === 0) return 0

  // 获取最早开始训练的时间，默认为12个月前
  const oneYearAgo = Date.now() - 365 * DAY

  // 获取病人在该时间段内的所有训练数据，按周分组 - 结果中already包含了限制后的perform_count
  const weeklyPerforms = count_weekly_action_performs.all({
    patient_id,
    start_time: oneYearAgo,
    end_time: Date.now(),
  })

  // 按周分组训练数据
  const weekMap = new Map<
    number,
    Map<number, { actual: number; required: number }>
  >()

  for (const perform of weeklyPerforms) {
    if (!weekMap.has(perform.week_start)) {
      weekMap.set(
        perform.week_start,
        new Map<number, { actual: number; required: number }>(),
      )
    }
    weekMap.get(perform.week_start)!.set(perform.action_id, {
      actual: perform.perform_count,
      required: perform.required_count,
    })
  }

  // 计算每周是否达标
  let compliantWeeks = 0

  for (const [weekStart, actionCounts] of weekMap.entries()) {
    let weekCompliant = true

    // 检查每个动作是否达到计划的训练次数
    for (const plan of training_plans) {
      const actionId = plan.action_id
      const actionData = actionCounts.get(actionId)

      // 如果没有该动作的数据，或者实际计数小于要求计数，则不达标
      if (!actionData || actionData.actual < actionData.required) {
        weekCompliant = false
        break
      }
    }

    if (weekCompliant) {
      compliantWeeks++
    }
  }

  return compliantWeeks
}

function HomePage(attrs: { title: string }, context: Context) {
  let user = getAuthUser(context)
  let patient_id = user?.id!
  let role = getAuthUserRole(context)
  let isPatient = role === 'patient'

  // 获取病人所有的训练计划
  let training_plans = filter(proxy.training_plan, { patient_id })

  // 计算总计划训练次数（每天）
  let daily_required_count = 0
  for (const plan of training_plans) {
    const timesPerDay = plan.times_per_day || 0
    daily_required_count += timesPerDay
  }

  // 获取每日训练次数数据（已经在SQL中限制了每个动作的最大计数为每日训练目标次数）
  let dailyTrainCounts = select_daily_train_count.all({
    patient_id,
  })

  type DailyCount = { date: string; count: number; time: number }
  let trainCounts: DailyCount[] = []

  for (let row of dailyTrainCounts) {
    let date = new TimezoneDate(row.train_date)
    date.timezone = +8
    let m = date.getMonth() + 1
    let d = date.getDate()
    let dateStr = `${m}-${d}`

    trainCounts.push({
      date: dateStr,
      count: row.count,
      time: row.train_date,
    })
  }

  trainCounts.sort((a, b) => a.time - b.time)
  let train_labels = trainCounts.map(item => item.date)
  let train_values = trainCounts.map(item => item.count)

  // 计算完成率数据
  let completion_rate_values: number[] = []
  if (daily_required_count > 0) {
    completion_rate_values = train_values.map(
      count => (count / daily_required_count) * 100,
    )
  }

  // 保留原有的评分数据以备将来可能需要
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

  // 计算达标周数
  let compliantWeeksCount = calculateComplianceWeeks(patient_id)
  let ComplianceWeeks = (
    <Locale
      en={`${compliantWeeksCount} Weeks`}
      zh_hk={`${compliantWeeksCount}週`}
      zh_cn={`${compliantWeeksCount}周`}
    />
  )

  // 计算今日训练状态
  let date_start_time = get_date_start_time()
  let first_train = select_today_first_train.get({
    patient_id,
    date_start_time,
  })
  let last_train = select_today_last_train.get({
    patient_id,
    date_start_time,
  })

  // 获取今日训练完成情况
  let today_completion_status = select_today_training_completion.all({
    patient_id,
    date_start_time,
  })

  // 默认训练状态为未开始
  let training_status = 'not_started'

  // 如果有训练记录，则至少是进行中
  if (today_completion_status.length > 0) {
    training_status = 'in_progress'

    // 检查是否所有训练计划都已完成
    let allCompleted = true

    for (const status of today_completion_status) {
      // 如果任何一个动作未完成要求次数，则标记为未全部完成
      if (status.actual_count < status.required_count) {
        allCompleted = false
        break
      }
    }

    // 如果所有训练都已完成，则标记为已完成
    if (allCompleted && training_plans.length > 0) {
      training_status = 'completed'
    }
  }

  // 根据训练状态设置显示文本和颜色
  let today_status_text
  let today_card_color = 'light' // 默认背景色

  if (training_status === 'not_started') {
    today_status_text = (
      <Locale en="Not started" zh_hk="未開始" zh_cn="未开始" />
    )
  } else if (training_status === 'in_progress') {
    today_status_text = (
      <Locale en="In progress" zh_hk="進行中" zh_cn="进行中" />
    )
    today_card_color = 'tertiary' // 使用浅紫色
  } else {
    today_status_text = <Locale en="Completed" zh_hk="已完成" zh_cn="已完成" />
    today_card_color = 'primary' // 使用与达标周数相同的背景色
  }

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
              <IonButton
                class="see-all"
                fill="clear"
                url="/stats-detail"
                hidden
              >
                <Locale en="See more" zh_hk="查看更多" zh_cn="查看更多" />
              </IonButton>
            )}
          </h2>
          <ion-card color="light">
            <ion-card-content>
              {train_values.length === 0 ? (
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
                              en: 'Daily Training Count',
                              zh_hk: '每日訓練次數',
                              zh_cn: '每日训练次数',
                            },
                            context,
                          ),
                          data: train_values,
                          borderColor: '#3880ff',
                        },
                        {
                          label: Locale(
                            {
                              en: 'Completion Rate (%)',
                              zh_hk: '完成率 (%)',
                              zh_cn: '完成率 (%)',
                            },
                            context,
                          ),
                          data: completion_rate_values,
                          borderColor: '#ff3860',
                          backgroundColor: 'rgba(255, 56, 96, 0.1)',
                        },
                      ]}
                      data_labels={train_labels}
                    />
                  </div>
                </>
              )}
            </ion-card-content>
          </ion-card>
          <div class="d-flex card-row">
            <ion-card color="primary" class="flex-grow">
              <ion-card-header align="center">
                <ion-card-title>{ComplianceWeeks}</ion-card-title>
                <ion-card-subtitle>
                  <Locale
                    en="Compliance Weeks"
                    zh_hk="達標週數"
                    zh_cn="达标周数"
                  />
                </ion-card-subtitle>
              </ion-card-header>
            </ion-card>

            <Link
              href="/app/train"
              tagName="ion-card"
              color={today_card_color}
              class="flex-grow"
              style="cursor: pointer;"
            >
              <ion-card-header align="center">
                <ion-card-title
                  color={
                    training_status === 'completed'
                      ? 'success'
                      : training_status === 'in_progress'
                        ? 'warning'
                        : 'medium'
                  }
                >
                  {today_status_text}
                </ion-card-title>
                <ion-card-subtitle>
                  <Locale
                    en="Today's Practice Time"
                    zh_hk="今日練習"
                    zh_cn="今日练习"
                  />
                </ion-card-subtitle>
              </ion-card-header>
            </Link>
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
