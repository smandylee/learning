import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('error_log'))) {
    await knex.schema.createTable('error_log', table => {
      table.increments('id')
      table.integer('user_id').unsigned().nullable().references('user.id')
      table.integer('timestamp').notNullable()
      table.text('title').notNullable()
      table.text('error').notNullable()
      table.integer('url_id').unsigned().notNullable().references('url.id')
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('error_log')
}
