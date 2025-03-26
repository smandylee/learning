import { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('training_plan', table => {
    table.integer('days_per_week').notNullable().defaultTo(7)
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('training_plan', table => {
    table.dropColumn('days_per_week')
  })
}
