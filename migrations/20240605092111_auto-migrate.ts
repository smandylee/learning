import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('file')

  if (!(await knex.schema.hasTable('action'))) {
    await knex.schema.createTable('action', table => {
      table.increments('id')
      table.text('name').notNullable()
      table.text('desc').notNullable()
      table.text('filename').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('sample'))) {
    await knex.schema.createTable('sample', table => {
      table.increments('id')
      table.text('filename').notNullable().unique()
      table.text('sampler').notNullable()
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('sample')
  await knex.schema.dropTableIfExists('action')

  if (!(await knex.schema.hasTable('file'))) {
    await knex.schema.createTable('file', table => {
      table.increments('id')
      table.text('filename').notNullable().unique()
      table.text('sampler').notNullable()
      table.timestamps(false, true)
    })
  }
}
