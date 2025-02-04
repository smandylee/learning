import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('a2_form'))) {
    await knex.schema.createTable('a2_form', table => {
      table.increments('id').references('sampler.id')
      table.integer('pa_repetitions').nullable()
      table.integer('ta_repetitions').nullable()
      table.integer('ka_repetitions').nullable()
      table.integer('pataka_repetitions').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('a2_form')
}
