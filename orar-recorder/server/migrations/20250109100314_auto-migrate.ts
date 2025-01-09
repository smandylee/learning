import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('b3_form'))) {
    await knex.schema.createTable('b3_form', table => {
      table.increments('id')
      table.specificType('read_semg_chewing', 'real').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('b3_form')
}
