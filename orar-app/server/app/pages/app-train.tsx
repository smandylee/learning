import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { Context } from '../context.js'
// import { mapArray } from '../components/fragment.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { usePhotoGallery } from '../components/usePhotoGallery'
import { IonButton } from '../components/ion-button.js'

let pageTitle = 'Detection'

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

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title role="heading" aria-level="1">
          {pageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <div class="wrapper">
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

    <ion-footer>
      {appIonTabBar}
      {selectIonTab('train')}
    </ion-footer>
    {fitIonFooter}
  </>
)

let routes = {
  '/app/train': {
    title: title(pageTitle),
    description: 'TODO',
    node: page,
  },
} satisfies Routes

export default { routes }
