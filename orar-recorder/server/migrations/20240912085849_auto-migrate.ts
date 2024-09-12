import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    // alter column (error.stack) to be nullable

    let error_rows = await knex.select('*').from('error')

    await knex.schema.dropTable('error')

    if (!(await knex.schema.hasTable('error'))) {
      await knex.schema.createTable('error', table => {
        table.increments('id')
        table.integer('device_id').unsigned().notNullable().references('device.id')
        table.text('error').notNullable()
        table.text('message').notNullable()
        table.text('name').notNullable()
        table.text('stack').nullable()
        table.text('client_version').nullable()
        table.text('server_version').nullable()
        table.timestamps(false, true)
      })
    }

    for (let row of error_rows) {
      await knex.insert(row).into('error')
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    // alter column (error.stack) to be non-nullable

    let error_rows = await knex.select('*').from('error')

    await knex.schema.dropTable('error')

    if (!(await knex.schema.hasTable('error'))) {
      await knex.schema.createTable('error', table => {
        table.increments('id')
        table.integer('device_id').unsigned().notNullable().references('device.id')
        table.text('error').notNullable()
        table.text('message').notNullable()
        table.text('name').notNullable()
        table.text('stack').notNullable()
        table.text('client_version').nullable()
        table.text('server_version').nullable()
        table.timestamps(false, true)
      })
    }

    for (let row of error_rows) {
      await knex.insert(row).into('error')
    }
  }
}
