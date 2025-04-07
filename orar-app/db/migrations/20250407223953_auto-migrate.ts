import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('service_user', table => {
    table.renameColumn('high_blood_pressure', 'has_high_blood_pressure')
    table.renameColumn('high_blood_sugar', 'has_high_blood_sugar')
    table.renameColumn('high_blood_fat', 'has_high_blood_fat')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('service_user', table => {
    table.renameColumn('has_high_blood_fat', 'high_blood_fat')
    table.renameColumn('has_high_blood_sugar', 'high_blood_sugar')
    table.renameColumn('has_high_blood_pressure', 'high_blood_pressure')
  })
}
