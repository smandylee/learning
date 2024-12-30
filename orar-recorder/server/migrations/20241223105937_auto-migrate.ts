import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('s8_form'))) {
    await knex.schema.createTable('s8_form', table => {
      table.increments('id')
      table.integer('memory_score').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('s8_form')
}
