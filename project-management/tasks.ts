export type Task = {
  id?: number
  name: string
  deadline?: string
  status?: 'todo' | 'in-progress' | 'done'
  need_to_confirm_with_client?: boolean
  estimated_duration?: number
  desc?: string | string[]
  steps?: Task[]
}

let tasks: Task[] = []

tasks.push({
  name: 'Orar App Ready to Launch',
  deadline: '2025-03-14',
  steps: [
    { name: '1. Assessment' },
    {
      name: '2. Training Game',
      steps: [
        { name: 'Game UI' },
        { name: 'Training Target Score Setting from DB' },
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
                { name: 'How many days per week', status: 'todo' },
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
        },
        {
          name: 'General Public View',
          desc: 'No need to keep record, only show result on website',
        },
      ],
    },
  ],
})

async function main() {}
main().catch(e => console.error(e))
