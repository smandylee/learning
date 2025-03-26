import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('action_sample_no_score'))) {
    await knex.schema.createTable('action_sample_no_score', table => {
      table.increments('id')
      table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
      table.integer('action_id').unsigned().nullable().references('action.id')
      table.text('version').notNullable()
      table.integer('frames').nullable()
      table.specificType('fps', 'real').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('action_sample_no_score')
}
