import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('c3_form'))) {
    await knex.schema.createTable('c3_form', table => {
      table.increments('id')
      table.specificType('read_semg_rsst_c3', 'real').nullable()
      table.timestamps(false, true)
    })
  }
  await knex.schema.alterTable('c1_form', table => {
    table.foreign('id').references('sampler.id')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('c1_form', table => {
    table.dropForeign('id')
  })
  await knex.schema.dropTableIfExists('c3_form')
}
