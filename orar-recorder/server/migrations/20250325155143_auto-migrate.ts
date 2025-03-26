import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('ddk_sample_score'))) {
    await knex.schema.createTable('ddk_sample_score', table => {
      table.increments('id')
      table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
      table.integer('total_times').notNullable()
      table.integer('correct_times').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('ddk_sample_score')
}
