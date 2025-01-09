import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('d1_form'))) {
    await knex.schema.createTable('d1_form', table => {
      table.increments('id')
      table.boolean('read_semg_vowel_1_done').nullable()
      table.text('read_semg_vowel_1_input').nullable()
      table.boolean('read_semg_vowel_2_done').nullable()
      table.text('read_semg_vowel_2_input').nullable()
      table.boolean('read_semg_vowel_3_done').nullable()
      table.text('read_semg_vowel_3_input').nullable()
      table.timestamps(false, true)
    })
  }
  await knex.schema.alterTable('c3_form', table => {
    table.foreign('id').references('sampler.id')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('c3_form', table => {
    table.dropForeign('id')
  })
  await knex.schema.dropTableIfExists('d1_form')
}
