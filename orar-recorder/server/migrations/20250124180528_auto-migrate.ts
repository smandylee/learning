import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('b1_form')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('b1_form'))) {
    await knex.schema.createTable('b1_form', table => {
      table.increments('id').references('sampler.id')
      table.boolean('read_semg_resting_b1').nullable()
      table.timestamps(false, true)
    })
  }
}
