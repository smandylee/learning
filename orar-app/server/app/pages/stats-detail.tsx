import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'

let pageTitle = 'Stats'

let style = Style(/* css */ `
#StatsDetail {

}
ion-item{
  margin: 0.5rem 0;
}

ion-card{
  width: 100%;
  margin-left: 0 ;
  margin-top: 10px;
  margin-bottom: 10px;
  background-color: #eaddff;
  
}
ion-row{
  margin-bottom: -1rem;
  margin-top: -1rem;
}

ion-card-subtitle{
  font-size: 0.5rem;
  text-align: center;
}
ion-card-title{
  font-size: 1rem;
  text-align: center;
}

`)

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <IonBackButton href="/app/home" backText="Home" color="light" />
        <ion-title role="heading" aria-level="1">
          {pageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content color="light">
      <ion-list inset class="ion-padding">
        <ion-segment color="primary" value="daily">
          <ion-segment-button value="daily" content-id="daily">
            Daily
          </ion-segment-button>
          <ion-segment-button value="weekly" content-id="weekly">
            Weekly
          </ion-segment-button>
          <ion-segment-button value="monthly" content-id="monthly">
            Monthly
          </ion-segment-button>
        </ion-segment>
        <ion-segment-view>
          <ion-segment-content id="daily">
            <div>
              <canvas id="myChart"></canvas>
            </div>
            <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
            <script>
              {`var ctx = document.getElementById('myChart');
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Orange'],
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
          </ion-segment-content>
          <ion-segment-content id="weekly">
            {/* <div>
              <canvas id="myChart"></canvas>
            </div>
            <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>

            <script>
              {`const ctx = document.getElementById('myChart');

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Orange'],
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
            </script> */}
          </ion-segment-content>
          <ion-segment-content id="monthly">
            {/* <div>
              <canvas id="myChart"></canvas>
            </div>
            <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>

            <script>
              {`const ctx = document.getElementById('myChart');

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Orange'],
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
            </script> */}
          </ion-segment-content>
        </ion-segment-view>

        <ion-item color="light">xx</ion-item>
        <ion-item color="light">xx</ion-item>
      </ion-list>
      <ion-list inset class="ion-padding">
        <ion-grid>
          <ion-row>
            <ion-col>
              <ion-card>
                <ion-card-header>
                  <ion-card-title>3 Days</ion-card-title>
                  <ion-card-subtitle>Highest Streak</ion-card-subtitle>
                </ion-card-header>
              </ion-card>
            </ion-col>
            <ion-col>
              <ion-card>
                <ion-card-header>
                  <ion-card-title>59 min</ion-card-title>
                  <ion-card-subtitle>Next Session</ion-card-subtitle>
                </ion-card-header>
              </ion-card>
            </ion-col>
          </ion-row>
          <ion-row>
            <ion-col>
              <ion-card>
                <ion-card-header>
                  <ion-card-title>80°</ion-card-title>
                  <ion-card-subtitle>Max Angle</ion-card-subtitle>
                </ion-card-header>
              </ion-card>
            </ion-col>
            <ion-col>
              <ion-card>
                <ion-card-header>
                  <ion-card-title>Good</ion-card-title>
                  <ion-card-subtitle>Recovery Pace</ion-card-subtitle>
                </ion-card-header>
              </ion-card>
            </ion-col>
          </ion-row>
        </ion-grid>
      </ion-list>
    </ion-content>

    <ion-footer>
      {appIonTabBar}
      {selectIonTab('train')}
    </ion-footer>
    {fitIonFooter}
  </>
)

let routes = {
  '/stats-detail': {
    title: title(pageTitle),
    description: 'TODO',
    node: page,
  },
} satisfies Routes

export default { routes }
