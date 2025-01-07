import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('c4_form'))) {
    await knex.schema.createTable('c4_form', table => {
      table.increments('id')
      table.enum('liquid', ['liquid_0', 'liquid_1', 'liquid_2', 'liquid_3', 'liquid_4']).nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('c4_form')
}
