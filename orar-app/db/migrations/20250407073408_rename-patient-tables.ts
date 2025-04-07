import type { Knex } from 'knex'

let tables = [
  'vital_signs',
  'relative',
  'training_plan',
  'diagnosis_report',
  'diagnosis_report_action',
  'action_perform',
]

export async function up(knex: Knex): Promise<void> {
  for (let table of tables) {
    await knex.schema.renameTable(table, table + '_old')
  }
}

export async function down(knex: Knex): Promise<void> {
  for (let table of tables) {
    await knex.schema.renameTable(table + '_old', table)
  }
}
