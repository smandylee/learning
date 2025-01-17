import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('action'))) {
    await knex.schema.createTable('action', table => {
      table.increments('id')
      table.text('type').notNullable().unique()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('sampler'))) {
    await knex.schema.createTable('sampler', table => {
      table.increments('id')
      table.text('name').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('sample'))) {
    await knex.schema.createTable('sample', table => {
      table.increments('id')
      table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.text('channel_set').notNullable()
      table.text('session_date').notNullable()
      table.text('session_time').notNullable()
      table.specificType('start_time', 'real').notNullable()
      table.specificType('end_time', 'real').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('sample_row'))) {
    await knex.schema.createTable('sample_row', table => {
      table.increments('id').references('sample.id')
      table.binary('rows').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('sample_row')
  await knex.schema.dropTableIfExists('sample')
  await knex.schema.dropTableIfExists('sampler')
  await knex.schema.dropTableIfExists('action')
}
