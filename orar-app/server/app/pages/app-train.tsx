import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { Context } from '../context.js'
// import { mapArray } from '../components/fragment.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { IonButton } from '../components/ion-button.js'
import { Locale } from '../components/locale.js'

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

function Page(attrs: { title: string }, context: Context) {
  let { title } = attrs
  let to_do_count = 10
  let done_count = 3
  // to_do_count = 0

  function render_status() {
    if (to_do_count === 0 && done_count === 0) {
      return (
        <p>
          <Locale en="No training assigned" zh_hk="未有訓練" zh_cn="没有训练" />
        </p>
      )
    }
    if (to_do_count === 0 && done_count > 0) {
      return (
        <>
          <p>
            <Locale
              en="Finished all actions"
              zh_hk="已完成所有動作"
              zh_cn="已完成所有动作"
            />
          </p>
        </>
      )
    }
    return (
      <>
        <ion-progress-bar value={done_count / (to_do_count + done_count)} />
        <p>
          <Locale
            en={`Completed ${done_count} actions`}
            zh_hk={`已完成 ${done_count} 個動作`}
            zh_cn={`已完成 ${done_count} 个动作`}
          />
        </p>
        <p>
          <Locale
            en={`Pending ${to_do_count} actions`}
            zh_hk={`還有 ${to_do_count} 個動作`}
            zh_cn={`还剩 ${to_do_count} 个动作`}
          />
        </p>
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

      <ion-content class="ion-padding">
        <h1>
          <Locale en="Today's Training" zh_hk="今日訓練" zh_cn="今日训练" />
        </h1>
        <div style="font-size: 1.5rem">{render_status()}</div>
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
      let t = Locale({ en: 'Training', zh_hk: '訓練', zh_cn: '训练' }, context)
      return {
        title: title(t),
        description: 'training action list',
        node: <Page title={t} />,
      }
    },
  },
} satisfies Routes

export default { routes }
