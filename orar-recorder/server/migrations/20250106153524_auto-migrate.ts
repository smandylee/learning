import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('b1_form', table => {
    table.foreign('id').references('sampler.id')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('b1_form', table => {
    table.dropForeign('id')
  })
}
