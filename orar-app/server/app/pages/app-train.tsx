import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { Context } from '../context.js'
// import { mapArray } from '../components/fragment.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
let pageTitle = 'Train'

let style = Style(/* css */ `
#train {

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
      </ion-card>
    </div>

    <ion-footer>
      {appIonTabBar}
      {selectIonTab('train')}
    </ion-footer>
    {fitIonFooter}
  </>
)

// let items = [
//   { title: 'Android', slug: 'md' },
//   { title: 'iOS', slug: 'ios' },
// ]

// function Main(attrs: {}, context: Context) {
//   return (
//     <>
//       <ion-list>
//         {mapArray(items, item => (
//           <ion-item>
//             {item.title} ({item.slug})
//           </ion-item>
//         ))}
//       </ion-list>
//     </>
//   )
// }

let routes = {
  '/app/train': {
    title: title(pageTitle),
    description: 'TODO',
    node: page,
  },
} satisfies Routes

export default { routes }
