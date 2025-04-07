export type Task = {
  id?: number
  name: string
  deadline?: string
  status?: 'todo' | 'in-progress' | 'to-review' | 'done' | 'blocked'
  need_to_confirm_with_client?: boolean
  estimated_duration?: number
  desc?: string | string[]
  steps?: Task[]
}

let tasks: Task[] = []

tasks.push({
  name: 'Orar App Ready to Launch',
  deadline: '2025-03-14',
  desc: [
    '(high priority)',
    '1 open jaw', // test using mouth, as jaw position is not accurate
    // '2 jaw left',
    // '3 jaw right',
    '2 tongue up',
    '3 tongue down',
    '4 lip retraction',
    '5 tongue right',
    '6 tongue left',
    '7 DDK',
    '8 ah length', // test in app
    '(lower priority)',
    '9 face at rest',
    '10 lip protrusion',
  ],
  steps: [
    {
      name: '1. Assessment',
      steps: [
        { name: 'demo image / video for each actions' },
        { name: 'store cannot detect cases', desc: ['show to clinicians'] },
        {
          name: 'Tongue Detection',
          steps: [
            {
              name: 'detect tip of tongue',
              status: 'done',
            },
            {
              name: 'calculate tongue direction',
              steps: [
                { name: 'up t4', desc: 'tongue tip to nose', status: 'todo' },
                { name: 'down t4', desc: 'tongue tip to jaw bottom', status: 'todo' },
                {
                  name: 'left/right t4',
                  status: 'todo',
                  desc: [
                    'tongue tip to left/right edge of the diagonal edge square',
                    'the diagonal edge square top is nose, bottom is jaw bottom',
                    'the width of the square is height * 2',
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'try to make jaw bottom more accurate',
          steps: [
            { name: 'use custom model ot detect jaw bottom', status: 'done' },
            { name: 'write new formula using the jaw', status: 'todo' },
          ],
        },
        { name: 'try 3 vertical lines (face left, face middle, face right)' },
        {
          name: 'Revise Formula of each actions',
          status: 'todo',
          steps: [
            {
              name: 'take sample for accuracy checking',
              desc: ['sampling with ratio of 6:4 for patient:healthy (more patient)'],
            },
            {
              name: 'record the reviewer',
              desc: [
                'tech team will check for healthy samples',
                'RA team will check for patient, and also double check tech team marking',
              ],
            },
            { name: '1 open jaw', desc: ['v5'] },
            { name: '2/3/5/6 tongue left/right/up/down', desc: ['t2', 't3'] },
            { name: '4 lip retraction', desc: ['v4'] },
            {
              name: '7 DDK',
              steps: [
                {
                  name: 'make UI',
                  status: 'in-progress',
                  steps: [{ name: 'show the audio volume or spectrogram chart' }],
                },
                { name: 'update DB' },
                {
                  name: 'update API',
                  steps: [
                    { name: 'action list' },
                    { name: 'checking progress' },
                    { name: 'read/write total times and correct times' },
                  ],
                },
                { name: 'deploy for data team to operate' },
              ],
            },
            { name: '8 ah length' },
          ],
        },
        { name: 'Check if each action score is normal distribution' },
        {
          name: 'Find the score range for each action',
          desc: 'min, max, standard deviation',
        },
        { name: 'Normalize each action score into Standard Score' },
        {
          name: 'Video Analysis',
          desc: 'Collect and store video analysis data',
          steps: [
            { name: 'run statistics to find maximum confidence for each exp video' },
            {
              name: 'data collection during app usage',
              steps: [
                { name: 'collect maximum confidence of each in app detection' },
                { name: 'record cannot-detect incidents' },
                {
                  name: 'store detection data',
                  steps: [
                    { name: 'store facelandmark positions', desc: "confirm if it's already done", status: 'todo' },
                    { name: 'store tongue positions', status: 'todo' },
                  ],
                },
              ],
            },
            {
              name: 'face orientation check',
              desc: 'ensure proper face positioning during training/diagnosis',
              steps: [
                { name: 'check if face is directly facing camera' },
                { name: 'require 70% of time facing directly' },
                { name: 'show warning when face not properly oriented' },
              ],
            },
            {
              name: 'DDK analysis improvements',
              steps: [
                {
                  name: 'sample-based verification',
                  desc: 'take 15% of samples to check DDK correctness',
                },
                {
                  name: 'measurement metrics',
                  steps: [
                    { name: 'total rate count' },
                    {
                      name: 'correct rate check',
                      desc: ['binary correct or incorrect', 'no partial correct'],
                    },
                    {
                      name: 'store total count and duration',
                      desc: 'the per minute rate is calculated by total count / duration',
                    },
                  ],
                },
              ],
            },
            {
              name: 'threshold review',
              desc: 'get RA to review confidence thresholds',
              steps: [
                {
                  name: 'review facelandmarker confidence threshold',
                  status: 'todo',
                  steps: [{ name: 'check from winsy review', desc: ['all non-marked cases are treated as accurate'] }],
                },
                { name: 'review DDK accuracy threshold', status: 'todo', desc: ['to be done by Ka Ming and Ines'] },
              ],
            },
          ],
        },
      ],
    },
    {
      name: '2. Training Game',
      steps: [
        {
          name: 'Game UI',
          steps: [
            {
              name: 'open jaw wide - eat apple',
              status: 'in-progress',
              steps: [
                {
                  name: 'hold when mouth is big',
                  steps: [
                    { name: 'e.g. hold 1 second switch to next photo' },
                    { name: 'total 5 second, 5 images', desc: 'the apple is bitten after each second' },
                    { name: 'default hold 5 seconds, configurable by clinician' },
                    { name: 'eat entire apple after holding full duration (dynamic duration)' },
                    { name: 'store both max score and duration above threshold' },
                    { name: 'support multiple versions in history view' },
                  ],
                },
                { name: 'show both size and duration to clinician' },
              ],
            },
            {
              name: 'jaw left / right - push bacteria',
              status: 'todo',
              desc: ["don't be too hard"],
              steps: [{ name: 'bacteria move away after trigger' }],
            },
            {
              name: 'lip retraction - brush tooth',
              status: 'todo',
              steps: [
                { name: 'fix bug of tooth brush still on screen when go back page' },
                { name: 'refactor to be like apple / tongue game with tsx' },
              ],
            },
            {
              name: 'tongue left / right - lick rice / candy on face',
              status: 'todo',
              steps: [
                { name: 'add doughnut and cake shapes for variety' },
                { name: 'randomize object position toward easier direction' },
                { name: 'use Euler distance (circle) for training mode' },
                { name: 'allow reset game with tongue back to center' },
                { name: 'add 5 second timeout for easier next attempt' },
                { name: 'set default 20 times training' },
                {
                  name: 'combine left/right into same game',
                  desc: 'lower priority',
                },
              ],
            },
            {
              name: 'tongue up/down training',
              status: 'todo',
              steps: [
                { name: 'add cotton candy and stick candy shapes' },
                { name: 'use different shapes instead of just colors' },
                {
                  name: 'combine up/down into same game',
                  desc: 'lower priority',
                },
              ],
            },
            {
              name: 'DDK',
              steps: [
                {
                  name: '/pa/ - pop bubble paper',
                  status: 'in-progress',
                  steps: [
                    {
                      name: 'make the bubble more visible',
                      desc: 'in darker gray color',
                    },
                    {
                      name: 'show accuracy in color',
                      steps: [
                        { name: 'accurate -> colorful, like candy crush' },
                        { name: 'not accurate -> plain color (black or gray)' },
                      ],
                    },
                  ],
                },
                {
                  name: '/ta/ gas stove',
                  status: 'in-progress',
                  steps: [
                    { name: 'fix the flame position' },
                    {
                      name: 'show accuracy',
                      steps: [{ name: 'in color' }, { name: 'in size' }],
                    },
                  ],
                },
                {
                  name: '/ka/ - doll smile',
                  status: 'todo',
                  steps: [
                    {
                      name: 'make the doll more cartoon feel',
                      desc: ['current one looks terrible', 'use simple doll', 'use emoji, 5 level, no sad face'],
                    },
                    { name: 'show total count to clinician' },
                    { name: 'show average accuracy to clinician' },
                  ],
                },
                {
                  name: '/ah/ coin pusher',
                  steps: [
                    { name: 'make the coin shinny' },
                    { name: 'make the coin looks more like 3D' },
                    { name: 'add more coin, some overlap' },
                    { name: 'make background more colorful, not plain color' },
                    { name: 'allow mute' },
                    { name: '3D perspective, bigger when closer', desc: 'lower priority' },
                  ],
                },
              ],
            },
            { name: 'vowel elongation - push coin', status: 'todo' },
          ],
        },
        {
          name: 'Game Content Creation',
          steps: [
            {
              name: 'Game Description Text',
              steps: [
                {
                  name: 'get Ka Ming to write game descriptions',
                  desc: 'write descriptive text for each game/action',
                  status: 'in-progress',
                },
                {
                  name: "voice recording by Winsy's future PhD student",
                  desc: ['record voice instructions for each game', 'use the text from Ka Ming'],
                  status: 'blocked',
                },
                {
                  name: 'implement instruction in games',
                  desc: ['each game should show both text and audio instructions', 'allow replay audio instruction'],
                },
              ],
            },
          ],
        },
        { name: 'Training Target Score Setting from DB', status: 'blocked' },
        { name: 'Store training result into DB', status: 'todo' },
      ],
    },
    {
      name: '3. Web App',
      steps: [
        {
          name: 'Clinician View',
          steps: [
            {
              name: 'Batch Create Patient',
              steps: [
                { name: 'support data entry from web UI' },
                { name: 'support CSV import with template file given' },
                { name: 'support unique id from clinician organization' },
                { name: 'support gender as optional field' },
                { name: 'support date of birth / age as optional field' },
                {
                  name: 'support optional contact information',
                  desc: 'phone, email, address, etc.',
                },
                { name: 'support optional remarks' },
                {
                  name: 'auto create corresponding user record',
                  desc: ['not only patient record', 'do not require username', 'patient will login with phone number'],
                },
                {
                  name: 'support import without unique id',
                  steps: [
                    {
                      name: 'show reminding text',
                      desc: [
                        'we cannot map the patient without unique id',
                        'so any previous data cannot be linked',
                        'it will create new patient entry',
                      ],
                    },
                  ],
                },
                {
                  name: 'handle duplicated id',
                  desc: ['if importing patient with duplicated code', 'show the fields, e.g. name, gender, age, tel'],
                  steps: [
                    { name: 'check if importing patient unique id is duplicated with existing record' },
                    { name: 'show existing and new fields', desc: ['name', 'gender', 'age', 'tel', 'register date'] },
                    { name: 'high the different fields' },
                    { name: 'let clinician confirm to overwrite / update existing record' },
                  ],
                },
              ],
            },
            {
              name: 'Access Control',
              desc: 'The clinician should be able to access only their patients. Not other patients.',
            },
            {
              name: 'Batch Export Patient Data',
              steps: [
                {
                  name: 'select patients to export',
                  desc: 'support multi-select with checkbox',
                },
                {
                  name: 'select fields to export',
                  steps: [
                    { name: 'unique id from clinician organization' },
                    { name: 'assessment score' },
                    { name: 'training schedule' },
                    { name: 'training history' },
                  ],
                },
                { name: 'export as CSV for all selected patients' },
                {
                  name: 'export PDF report for each selected patient',
                  steps: [
                    { name: 'generate report in html' },
                    {
                      name: 'use the npm package "soffice" to convert html into pdf',
                    },
                  ],
                },
                {
                  name: 'Weekly Performance Report',
                  desc: ['Excel export of patient performance metrics', 'let clinician select which fields to export'],
                  steps: [
                    { name: 'show all patients weekly score averages' },
                    { name: 'include completion rate' },
                    { name: 'include performance metrics' },
                    { name: 'show if target scores were reached' },
                  ],
                },
              ],
            },
            {
              name: 'Radar Chart Visualization',
              desc: 'Interactive visualization of patient diagnosis/training data',
              steps: [
                { name: 'show last round diagnosis result of each action' },
                {
                  name: 'diagnosis comparison',
                  desc: ['show before/after comparison', 'allow toggle between latest only or multiple diagnoses'],
                  steps: [
                    {
                      name: 'allow choose multiple round for comparison',
                      desc: ['select by checkbox', 'display diagnose dates in descending order'],
                    },
                  ],
                },
                {
                  name: 'diagnose batch management',
                  desc: [
                    'support multi-day for each round',
                    'in case not enough time to diagnose all in a single day',
                    'support multiple diagnoses within short period (e.g. within a week)',
                    'for urgent cases with quick recovery, will do diagnosis multiple times a week',
                  ],
                  steps: [
                    { name: 'auto detect diagnoses within 7 days as same batch' },
                    { name: 'allow clinician to manually combine diagnoses into batches' },
                  ],
                },
                { name: 'each round use different color' },
                {
                  name: 'training mode visualization',
                  desc: [
                    'show weekly average score instead of last day result',
                    'group by calendar week, not rolling 7-day window',
                  ],
                  steps: [
                    {
                      name: 'allow custom range',
                      desc: [
                        'so the clinician can select a weekly range',
                        'or monthly range',
                        'the range is inclusive',
                      ],
                      status: 'todo',
                      steps: [{ name: 'select starting date' }, { name: 'select ending date' }],
                    },
                    { name: 'allow multiple range selection', status: 'done' },
                    {
                      name: 'show reminding if multiple range has overlap',
                      desc: ['still allow so', 'just show reminding text'],
                    },
                  ],
                },
              ],
            },
            {
              name: 'Customize Training Settings',
              desc: [
                'support different setting for each action, each patient',
                'default settings is supported by the system, allow clinician to customize',
                'the training can be updated, but the previous record should be kept',
                'create a treatment plan for each time, new changes is a new treatment plan for historical version',
                'the UI should be easy to operate',
              ],
              steps: [
                { name: 'Which actions to train', status: 'done' },
                {
                  name: 'How many days per week',
                  status: 'done',
                  desc: ['only specify how many days, not which days'],
                },
                { name: 'How many times per day', status: 'done' },
                { name: 'What is the target score', status: 'todo' },
                {
                  name: 'auto set training plan',
                  desc: 'based on diagnosis record',
                  steps: [
                    { name: 'use 70% of diagnosis score as default target score' },
                    { name: 'allow clinician to adjust target score' },
                  ],
                },
                {
                  name: 'track the training progress',
                  status: 'todo',
                  desc: 'each week start from monday, not sunday',
                },
              ],
            },
            {
              name: 'Training Plan Overview Page',
              desc: 'Dedicated page for efficient training plan management',
              steps: [
                {
                  name: 'Table view of training plans',
                  desc: [
                    'compact view requiring minimal clicking and scrolling',
                    'separate from diagnosis list page',
                    'matrix layout with patients as rows and actions as columns',
                  ],
                  steps: [
                    { name: 'show all actions and their settings in table format' },
                    { name: 'allow inline editing of training parameters' },
                    { name: 'show training frequency (days/week, times/day)' },
                    { name: 'show target scores' },
                    {
                      name: 'customizable columns',
                      desc: [
                        'let clinician choose which fields to display',
                        'default select all fields and patients',
                        'use checkbox to select subset',
                      ],
                      steps: [
                        { name: 'patient name/id' },
                        { name: 'action names' },
                        { name: 'target scores' },
                        { name: 'training frequency' },
                        { name: 'completion status' },
                      ],
                    },
                    {
                      name: 'batch operations',
                      steps: [
                        { name: 'support excel export of current settings' },
                        { name: 'support excel import to update multiple patients/actions' },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              name: 'Patient Account Management',
              steps: [
                {
                  name: 'demo patient accounts',
                  desc: [
                    'prepare demo patient account for each clinician to demo to their patients on how to use the app',
                    'do not allow delete this demo account',
                  ],
                },
                {
                  name: 'patient status control',
                  steps: [
                    { name: 'allow clinician to disable patients' },
                    { name: 'allow viewing disabled patients' },
                    { name: 'allow restore disabled patients' },
                  ],
                },
              ],
            },
            {
              name: 'export data wording',
              steps: [
                { name: 'export patient list', desc: ['服務使用者基本資料', 'patient profile'] },
                { name: 'export diagnose data', desc: ['Assessment report', '評估報告'] },
                { name: 'export training plan', desc: ['服務使用者訓練計劃', 'treatment plan'] },
                { name: 'export training data', desc: ['進度報告', 'progress report'] },
              ],
            },
            {
              name: 'export training data',
              steps: [
                {
                  name: 'date range selection',
                  desc: [
                    'allow custom range',
                    'with shortcut buttons to select a preset range',
                    'only need one segment, no need to select multiple start-end segments',
                  ],
                  steps: [
                    { name: 'custom start date, end date', status: 'to-review' },
                    /* TODO code test */
                    { name: 'shortcut to select last week (last 7 days)' },
                    { name: 'shortcut to select last month (30 days)' },
                    { name: 'shortcut to select last 3 months (90 days)' },
                    { name: 'shortcut to export all data', desc: ['starting from clinician register date, to today'] },
                  ],
                },
                {
                  name: 'weekly export mode',
                  desc: [
                    'default select weekly avg score',
                    'allow option to also include details (day 1, day 2, day 3)',
                  ],
                  steps: [
                    { name: 'export weekly avg score', status: 'to-review' },
                    {
                      name: 'export daily avg score of each day',
                      desc: ['counting as day 1, day 2, day 3, e.t.c.'],
                      status: 'todo',
                    },
                  ],
                },
                {
                  name: 'daily export mode',
                  desc: [
                    'default select daily avg score',
                    'allow option to also include each training details (attempt 1, attempt 2, e.t.c.)',
                  ],
                  steps: [
                    { name: 'export daily avg score', status: 'to-review' },
                    {
                      name: 'export each training details',
                      desc: ['attempt 1, attempt 2, e.t.c.', 'lower priority'],
                      status: 'todo',
                    },
                  ],
                },
                { name: 'export training data', desc: ['score', 'accuracy'], status: 'todo' },
              ],
            },
          ],
        },
        {
          name: 'Admin View',
          steps: [
            {
              name: 'Clinician Account Management',
              steps: [
                {
                  name: 'account deletion protection',
                  desc: [
                    'clinicians cannot delete their own account',
                    'must contact admin for account deletion',
                    'account deletion will disable all linked patient accounts',
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'Patient View',
          desc: 'Need to confirm show what aspect of data',
          need_to_confirm_with_client: true,
          steps: [
            {
              name: 'Patient Profile Management',
              steps: [
                {
                  name: 'multi-clinician patient handling',
                  desc: [
                    'support patients being linked to multiple clinicians',
                    'keep data separate between different clinician profiles',
                  ],
                  steps: [
                    { name: 'show all linked clinicians in patient profile' },
                    { name: 'allow selecting active clinician profile' },
                    { name: 'maintain separate data views per clinician' },
                  ],
                },
              ],
            },
            {
              name: 'show training progress',
              desc: ['for today', 'for this week'],
              steps: [
                { name: 'show days (done/total) of current week' },
                { name: 'press start training will count today as participating' },
                { name: 'show times (done/total) of current day' },
                { name: 'show weekly progress below daily progress' },
              ],
            },
            {
              name: 'home page improvements',
              steps: [
                {
                  name: 'training history visualization',
                  steps: [
                    { name: 'show training completion time for last 14 days' },
                    {
                      name: 'flexible time interval selection',
                      desc: ['lower priority'],
                      steps: [
                        { name: 'support per-day interval' },
                        { name: 'support per-week interval' },
                        { name: 'support per-month interval' },
                        { name: 'support per-3-month interval' },
                        { name: 'support per-year interval' },
                      ],
                    },
                    { name: 'ensure weeks start from Monday' },
                  ],
                },
                {
                  name: 'UI improvements',
                  steps: [
                    { name: 'change "not started" to "start training" and link to training action list' },
                    { name: 'hide booking functionality' },
                    { name: 'add more spacing (compensate for removed booking list)' },
                    { name: 'add banner image' },
                    {
                      name: 'add notice section at top',
                      desc: ['for announcements like health talks', 'lower priority'],
                    },
                  ],
                },
              ],
            },
            {
              name: 'patient profile updates',
              steps: [{ name: 'hide diagnosis report from patients' }, { name: 'show assigned clinician information' }],
            },
            {
              name: 'account type selection',
              desc: [
                'when the user as both general public signup and registered as a patient',
                'or when the user is patient of multiple clinician',
                'only show data of that profile, not integrated',
              ],
              steps: [
                {
                  name: 'add mode selection on login',
                  desc: [
                    'choose between "personal" mode',
                    'or select a clinician',
                    'only when the user has multiple profile',
                  ],
                },
              ],
            },
            { name: 'show target score', status: 'blocked' },
            { name: 'show demo action', status: 'done' },
          ],
        },
        {
          name: 'General Public View',
          desc: 'No need to keep record, only show result on website',
          steps: [
            { name: 'show training game' },
            {
              name: 'ask gender, age, make them optional',
              desc: 'set the target score based on gender and age',
            },
            { name: 'ask medical history', desc: 'like the demographic form' },
            {
              name: 'show result after game',
              desc: 'do not display historical score',
            },
            {
              name: 'store game stats',
              desc: ['include device id, age, gender, timestamp, action id, score, time used'],
            },
            {
              name: 'difficulty levels',
              desc: 'lower priority',
              steps: [{ name: 'Easy (-1.5 SD)' }, { name: 'Medium (0 SD)' }, { name: 'Hard (1.5 SD)' }],
            },
          ],
        },
      ],
    },
    {
      name: '4. Deployment',
      steps: [
        {
          name: 'identify high-cost spending',
          desc: [
            'identify any spending that will exceed $5000',
            'get approval for high-cost items',
            'above 5k need quotation',
            'below 5k can pay directly',
          ],
        },
      ],
    },
    {
      name: '5. UAT',
      steps: [
        {
          name: 'prepare UAT checklist',
          deadline: '2025-03-24',
          steps: [
            { name: 'create detailed checklist for clinician testing', status: 'todo' },
            { name: 'let winsy create simplified checklist for patient testing', status: 'blocked' },
          ],
        },
      ],
    },
    {
      name: '6. soft launch',
      desc: [
        'in booth, helper ask demographic questions, help elderly setup account',
        'April 8/10 soft launch with 30 people (general public)',
        'each session 1.5 - 2 hours',
      ],
      steps: [
        {
          name: 'collect demographic data',
          desc: ['all fields optional'],
          steps: [
            { name: 'name field' },
            { name: 'gender field' },
            { name: 'birthday field with year selector (roller or number input)' },
            { name: 'optional phone number' },
            {
              name: 'medical history section',
              desc: ['all fields optional', 'skip liquid field'],
              steps: [
                { name: 'stroke history' },
                { name: 'diabetes history' },
                { name: 'high blood fat history' },
                { name: 'high blood pressure history' },
              ],
            },
          ],
        },
        {
          name: 'verify code (sms or code)',
          desc: [
            'allow 5 minutes expire',
            'send sms before filling demographic form',
            'sms for elderly',
            'email for clinician',
          ],
        },
        {
          name: 'allow helper manually skip sms verify',
          desc: 'helper call the phone number',
        },
      ],
    },
  ],
})

tasks.push({
  name: 'Follow up of meeting on Mar 28',
  deadline: '2024-04-01', // For FBL demo and report
  steps: [
    {
      name: 'Game Updates',
      steps: [
        {
          name: 'Tongue Games Refinements',
          steps: [
            {
              name: 'tongue movement mechanics',
              desc: 'apply to all tongue games',
              steps: [
                { name: 'no need to hold position' },
                {
                  name: "don't require action reset by moving tongue back to center, start next target directly with non-overlapping random position",
                },
                { name: 'add 5 second timeout, next target will be easier' },
                { name: 'randomize position toward easier direction' },
                { name: 'use perpendicular distance for diagnosis mode' },
                { name: 'use Euler distance (circle) for training mode' },
                { name: 'set default 20 times training' },
              ],
            },
            {
              name: 'tongue left/right improvements',
              steps: [
                { name: 'add doughnut shape' },
                { name: 'add cake shape' },
                { name: 'use different shapes instead of just colors' },
              ],
            },
            {
              name: 'tongue up/down improvements',
              steps: [
                { name: 'add cotton candy shape' },
                { name: 'add stick candy shape' },
                { name: 'use different shapes instead of just colors' },
              ],
            },
          ],
        },
        {
          name: 'Open Mouth Game Updates',
          steps: [
            { name: 'require holding position' },
            { name: 'default 5 seconds hold time' },
            { name: 'allow clinician to configure hold duration' },
            { name: 'eat entire apple after full duration hold' },
            { name: 'store max score and duration above threshold' },
            { name: 'support multiple versions in history view' },
            {
              name: 'when hold 1 second, each time bit the apple',
              steps: [{ name: 'replace image' }, { name: 'play sound effect' }],
            },
          ],
        },
        {
          name: 'DDK Game Updates',
          steps: [
            { name: 'set default 5 second duration' },
            {
              name: 'prepare DDK game for FBL demo',
              desc: ['having the game is more important, improve the accuracy later'],
            },
          ],
        },
        {
          name: 'iPad Compatibility',
          steps: [
            { name: 'ensure live camera area is not too small' },
            { name: 'make game objects larger and easier to see' },
            { name: 'test all games on iPad' },
          ],
        },
      ],
    },
    {
      name: 'FBL Demo Preparation',
      deadline: '2024-04-01',
      steps: [
        {
          name: 'Demo Accounts Setup',
          steps: [
            { name: 'create clinician role account' },
            { name: 'create 2-3 demo patient accounts' },
            { name: 'add sample diagnosis data' },
            { name: 'add sample training data' },
            { name: 'use fixed verification code for demo accounts' },
          ],
        },
        { name: 'hide unfinished functions' },
        { name: 'remove game elements from diagnosis mode' },
        { name: 'prepare diagnosis report UI' },
      ],
    },
    {
      name: 'Training Plan Updates',
      steps: [
        {
          name: 'auto set training plan',
          desc: 'based on diagnosis record',
          steps: [
            { name: 'use 70% of diagnosis score as default target score' },
            { name: 'allow clinician to adjust target score' },
          ],
        },
      ],
    },
    {
      name: 'Vital Signs Tracking',
      steps: [
        {
          name: 'add vital signs input',
          desc: 'optional input before/after training',
          steps: [{ name: 'add to training progress page' }, { name: 'support multiple training actions' }],
        },
      ],
    },
    {
      name: 'Content and Documentation',
      steps: [
        { name: 'get game descriptions from Ka Ming' },
        {
          name: 'add report bug button',
          desc: 'lower priority',
        },
      ],
    },
    {
      name: 'Data Export',
      steps: [{ name: 'implement diagnosis data export' }],
    },
    {
      name: 'Task Assignments',
      steps: [{ name: 'SA to help with ah sound detection' }],
    },
  ],
})

tasks.push({
  name: 'Database Schema Update',
  steps: [
    { name: 'support general public' },
    { name: 'support multi-version diagnosis', desc: 'instead of currently only one final version' },
    { name: 'support multi-version training plan' },
  ],
})

tasks.push({
  name: 'soft launch prepare',
  steps: [
    { name: 'skip vital sign modal' },
    { name: 'hide vital sign from profile page' },
    { name: 'general public each day do 10 times' },
    { name: 'make demo video recording phone playing game' },
    { name: 'hide diagnosis report from both general public and patient', desc: 'in profile page' },
    { name: 'in profile page, show general public / service user' },
    { name: 'take less sample to avoid app crash' },
  ],
})

tasks.push({
  name: 'facial asymmetry',
  desc: 'for doctor review',
})

async function main() {}
main().catch(e => console.error(e))
