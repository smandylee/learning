import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('c1_form')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('c1_form'))) {
    await knex.schema.createTable('c1_form', table => {
      table.increments('id').references('sampler.id')
      table.boolean('read_semg_resting_c1').nullable()
      table.timestamps(false, true)
    })
  }
}
