export type Task = {
  id?: number
  name: string
  deadline?: string
  status?: 'todo' | 'in-progress' | 'done' | 'blocked'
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
              steps: [
                { name: 'test if the idmm keypoint annotation is accurate' },
                { name: 'make a keypoint dataset with tongue tip' },
                {
                  name: 'train a yolo pose model for tongue tip detection',
                  steps: [
                    {
                      name: 'try nano model',
                      desc: [
                        'take cropped image with only mouth region as input',
                        'try small image size, e.g. 128, if not accurate, try 256, try 384',
                        'if not accurate, try small model',
                      ],
                    },
                  ],
                },
              ],
            },
            {
              name: 'calculate tongue direction',
              steps: [
                {
                  name: 'left/right t1',
                  desc: 'tongue tip - inner eye line distance (far side)',
                },
                {
                  name: 'left/right/up/down t2',
                  desc: 'tongue tip - inner eye center',
                },
                {
                  name: 'left/right/up/down t3',
                  desc: 'tongue tip - mouth region',
                },
              ],
            },
          ],
        },
        {
          name: 'try to make jaw bottom more accurate, otherwise need to find compensation points, or use combined score',
        },
        { name: 'try 3 vertical lines (face left, face middle, face right)' },
        { name: 'Revise Formula of each actions' },
        { name: 'Check if each action score is normal distribution' },
        {
          name: 'Find the score range for each action',
          desc: 'min, max, standard deviation',
        },
        { name: 'Normalize each action score into Standard Score' },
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
                { name: 'add sound effect' },
                { name: 'move tooth brush' },
                { name: 'add white bubble', desc: 'lower priority' },
              ],
            },
            {
              name: 'tongue left / right - lick rice / candy on face',
              status: 'todo',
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
                  desc: 'not only patient record',
                  steps: [
                    { name: 'auto generate unique username', desc: 'do not link to personal data, e.g. nickname' },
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
              ],
            },
            {
              name: 'Radar Chart Visualization',
              desc: 'Interactive visualization of patient diagnosis/training data',
              steps: [
                { name: 'show last round diagnosis result of each action' },
                {
                  name: 'allow choose multiple round for comparison',
                  desc: ['select by checkbox', 'display diagnose dates in descending order'],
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
                  status: 'in-progress',
                  desc: ['only specify how many days, not which days'],
                },
                { name: 'How many times per day', status: 'done' },
                { name: 'What is the target score', status: 'todo' },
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
              name: 'show training progress',
              desc: ['for today', 'for this week'],
              steps: [
                { name: 'show days (done/total) of current week' },
                {
                  name: 'press start training will count today as participating',
                },
                { name: 'show times (done/total) of current day' },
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
          ],
        },
      ],
    },
    {
      name: '4. Deployment',
      steps: [
        {
          name: 'check / plan storage fee',
          desc: ['above 1.5w need quotation', 'below 1.5w can pay directly'],
        },
      ],
    },
    {
      name: '5. soft launch',
      desc: ['in booth, helper ask demographic questions, help elderly setup account'],
      steps: [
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

async function main() {}
main().catch(e => console.error(e))
