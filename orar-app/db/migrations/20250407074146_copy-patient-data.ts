import type { Knex } from 'knex'

let tables = [
  'vital_signs',
  'relative',
  'training_plan',
  'diagnosis_report',
  // 'diagnosis_report_action',
  'action_perform',
]

export async function up(knex: Knex): Promise<void> {
  // 1. copy patient -> service_user
  let rows = await knex.select('*').from('patient')
  for (let row of rows) {
    row.user_id = row.id
    await knex.insert(row).into('service_user')
  }

  // 2. copy old tables referencing to patient -> new tables
  for (let i = 0; i < tables.length; i++) {
    let table = tables[i]
    let table_progress = `${i + 1}/${tables.length} tables (${table})`
    console.log(`Progress: ${table_progress}`)
    rows = await knex.select('id').from(table + '_old')
    for (let i = 0; i < rows.length; i++) {
      let row_progress = `${i + 1}/${rows.length} rows`
      process.stdout.write(`\rProgress: ${table_progress} | ${row_progress}`)
      let id = rows[i].id
      let row = await knex
        .select('*')
        .from(table + '_old')
        .where({ id })
        .first()
      row.service_user_id = row.patient_id
      delete row.patient_id
      await knex.insert(row).into(table)
    }
    process.stdout.write('\n')
  }

  // 3. copy 2nd degree tables referencing to old tables -> new tables
  rows = await knex.select('*').from('diagnosis_report_action_old')
  for (let row of rows) {
    await knex.insert(row).into('diagnosis_report_action')
  }
}

export async function down(knex: Knex): Promise<void> {
  // 1. restore patient <- service_user
  let rows = await knex.select('*').from('service_user')
  for (let row of rows) {
    delete row.user_id
    await knex.insert(row).into('patient')
  }

  // 2. restore old tables referencing to patient <- new tables
  for (let i = 0; i < tables.length; i++) {
    let table = tables[i]
    let table_progress = `${i + 1}/${tables.length} tables (${table})`
    console.log(`Progress: ${table_progress}`)
    rows = await knex.select('id').from(table)
    for (let i = 0; i < rows.length; i++) {
      let row_progress = `${i + 1}/${rows.length} rows`
      process.stdout.write(`\rProgress: ${table_progress} | ${row_progress}`)
      let id = rows[i].id
      let row = await knex.select('*').from(table).where({ id }).first()
      row.patient_id = row.service_user_id
      delete row.service_user_id
      await knex.insert(row).into(table + '_old')
    }
    process.stdout.write('\n')
  }

  // 3. restore 2nd degree tables referencing to old tables <- new tables
  rows = await knex.select('*').from('diagnosis_report_action')
  for (let row of rows) {
    await knex.insert(row).into('diagnosis_report_action_old')
  }
}
