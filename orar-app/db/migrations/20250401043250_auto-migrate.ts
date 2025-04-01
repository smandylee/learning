import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('clinician', table => {
    table.dropUnique(['code'])
  })
  await knex.schema.alterTable('patient', table => {
    table.dropUnique(['code'])
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('patient', table => {
    table.unique(['code'])
  })
  await knex.schema.alterTable('clinician', table => {
    table.unique(['code'])
  })
}
