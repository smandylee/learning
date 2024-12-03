import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { count, filter } from 'better-sqlite3-proxy'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { Context } from '../context.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { IonButton } from '../components/ion-button.js'
import { Locale } from '../components/locale.js'
import { Link } from '../components/router.js'
import { actionListUrl } from './action-list.js'
import { getAuthUser } from '../auth/user.js'
import { proxy, User } from '../../../db/proxy.js'
import { db } from '../../../db/db.js'

let style = Style(/* css */ `
#train {
}
.wrapper {
  background-color: #eaddff; /* 紫色背景 */
  width: 90%; /* 宽度为屏幕宽度的40% */
  height: 80%; /* 高度为屏幕高度的70% */
  position: absolute; /* 绝对定位 */
  top: 50%; /* 从顶部开始，距离为屏幕高度的50% */
  left: 50%; /* 从左侧开始，距离为屏幕宽度的50% */
  transform: translate(-50%, -50%); /* 使.wrapper居中 */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px; /* 添加内边距以便卡片离.wrapper左右各20px */
}

.tutorial-text {
  font-size: 20px; /* 可以根据需要调整字体大小 */
  color: #9b5cff; /* 文本颜色为白色 */
}

ion-card {
  --background: #ffffff;
  --color: #ffffff;
  --border-radius: 40px;
  width: 80%;
  height: 80%;
  /* margin-top: 100px; */
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  margin-bottom: 40px;
}

ion-card-title {
  text-align: center;
  --color: #9b5cff;
}

ion-card-subtitle {
  text-align: center;
  --color: #9b5cff;
}

`)

let select_training_action = db.prepare<
  {
    patient_id: number
    count: number
  },
  {
    action_id: number
    count: number
  }
>(/* sql */ `
select
  action.id as action_id
, count(action_perform.id) as count
from action
left join action_perform on action.id = action_perform.action_id
where action.is_training = 1
  and (action_perform.is_training = 1 or action_perform.id is null)
  and (patient_id = :patient_id or :patient_id is null)
group by action.id
`)

export let train_times = 3

function TrainingPage(attrs: { title: string }, context: Context) {
  let user = getAuthUser(context)
  let { title } = attrs

  function render_status(user: User) {
    let done_action_count = 0
    let incomplete_action_count = 0

    let done_times_count = 0
    let incomplete_times_count = 0

    let actions = filter(proxy.action, { is_training: true })
    for (let action of actions) {
      let perform_count = count(proxy.action_perform, {
        action_id: action.id!,
        is_training: true,
        patient_id: user.id!,
      })
      done_times_count += Math.min(perform_count, train_times)
      if (perform_count < train_times) {
        incomplete_action_count++
        incomplete_times_count += train_times - perform_count
      } else {
        done_action_count++
      }
    }

    console.log({
      done_action_count,
      incomplete_action_count,
      done_times_count,
      incomplete_times_count,
    })

    // to_do_count = 0

    if (incomplete_action_count === 0 && done_action_count === 0) {
      return (
        <p>
          <Locale en="No training assigned" zh_hk="未有訓練" zh_cn="没有训练" />
        </p>
      )
    }
    return (
      <>
        <ion-progress-bar
          value={done_times_count / (incomplete_times_count + done_times_count)}
        />
        {incomplete_action_count === 0 && done_action_count > 0 ? (
          <>
            <p>
              <Locale
                en="Finished all actions"
                zh_hk="已完成所有動作"
                zh_cn="已完成所有动作"
              />
            </p>
          </>
        ) : (
          <>
            <p>
              <Locale
                en={`Completed ${done_action_count} actions`}
                zh_hk={`已完成 ${done_action_count} 個動作`}
                zh_cn={`已完成 ${done_action_count} 个动作`}
              />
            </p>
            <p>
              <Locale
                en={`Pending ${incomplete_action_count} actions`}
                zh_hk={`還有 ${incomplete_action_count} 個動作`}
                zh_cn={`还剩 ${incomplete_action_count} 个动作`}
              />
            </p>
          </>
        )}
        <div class="ion-text-center">
          <Link
            tagName="ion-button"
            href={actionListUrl({ type: 'training', patient: user.id! })}
            size="large"
            color="primary"
          >
            {done_times_count > 0 ? (
              <Locale
                en="Continue Training"
                zh_hk="繼續訓練"
                zh_cn="继续训练"
              />
            ) : (
              <Locale en="Start Training" zh_hk="開始訓練" zh_cn="开始训练" />
            )}
          </Link>
        </div>
      </>
    )
  }

  function main() {
    if (!user) {
      return (
        <>
          <p class="error">
            <Locale
              en="This page is only available to logged in users"
              zh_hk="此頁面只限已登入用戶使用"
              zh_cn="此页面仅限已登录用户使用"
            />
          </p>
          <Link href="/" tagName="ion-button" is-back>
            <Locale en="Login" zh_hk="登入" zh_cn="登录" />
          </Link>
        </>
      )
    }
    return (
      <>
        <h1>
          <Locale en="Today's Training" zh_hk="今日訓練" zh_cn="今日训练" />
        </h1>
        <div style="font-size: 1.5rem">{render_status(user)}</div>
      </>
    )
  }

  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar color="primary">
          <ion-title role="heading" aria-level="1">
            {title}
          </ion-title>
        </ion-toolbar>
      </ion-header>

      <div class="wrapper" hidden>
        <div class="tutorial-text">Tutorial</div>
        <ion-card>
          <ion-card-header>
            <ion-card-title>Step Number</ion-card-title>
            <ion-card-subtitle>Step Content</ion-card-subtitle>
          </ion-card-header>

          <ion-button fill="clear">Step 1</ion-button>
          <ion-button fill="clear">Step 2</ion-button>
          <ion-button fill="clear">Step 3</ion-button>

          <IonButton shape="round" url="/detection">
            Next
          </IonButton>
          <ionButton shape="round">Previous</ionButton>
        </ion-card>
      </div>

      <ion-content id="train" class="ion-padding">
        {main()}
      </ion-content>

      <ion-footer>
        {appIonTabBar}
        {selectIonTab('train')}
      </ion-footer>
      {fitIonFooter}
    </>
  )
}

let routes = {
  '/app/train': {
    resolve(context) {
      let t = Locale(
        { en: 'Training Progress', zh_hk: '訓練進度', zh_cn: '训练进度' },
        context,
      )
      return {
        title: title(t),
        description: 'training action list',
        node: <TrainingPage title={t} />,
      }
    },
  },
} satisfies Routes

export default { routes }
