import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('device'))) {
    await knex.schema.createTable('device', table => {
      table.increments('id')
      table.text('user_agent').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('error'))) {
    await knex.schema.createTable('error', table => {
      table.increments('id')
      table.integer('device_id').unsigned().notNullable().references('device.id')
      table.text('error').notNullable()
      table.text('message').notNullable()
      table.text('name').notNullable()
      table.text('stack').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('error')
  await knex.schema.dropTableIfExists('device')
}
