import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('training_plan', table => {
    table.renameColumn('train_times', 'times_per_day')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('training_plan', table => {
    table.renameColumn('times_per_day', 'train_times')
  })
}
