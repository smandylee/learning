import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('ddk_segment'))) {
    await knex.schema.createTable('ddk_segment', table => {
      table.increments('id')
      table.integer('ddk_sample_score_id').unsigned().notNullable().references('ddk_sample_score.id')
      table.specificType('start_time', 'real').notNullable()
      table.specificType('end_time', 'real').notNullable()
      table.enum('status', ['accurate', 'inaccurate']).nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('ddk_segment')
}
