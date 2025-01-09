import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('d2_form'))) {
    await knex.schema.createTable('d2_form', table => {
      table.increments('id')
      table.boolean('read_semg_pitch_1_done').nullable()
      table.text('read_semg_pitch_1_input').nullable()
      table.boolean('read_semg_pitch_2_done').nullable()
      table.text('read_semg_pitch_2_input').nullable()
      table.boolean('read_semg_pitch_3_done').nullable()
      table.text('read_semg_pitch_3_input').nullable()
      table.boolean('read_semg_pitch_4_done').nullable()
      table.text('read_semg_pitch_4_input').nullable()
      table.boolean('read_semg_pitch_5_done').nullable()
      table.text('read_semg_pitch_5_input').nullable()
      table.boolean('read_semg_pitch_6_done').nullable()
      table.text('read_semg_pitch_6_input').nullable()
      table.timestamps(false, true)
    })
  }
  await knex.schema.alterTable('d1_form', table => {
    table.foreign('id').references('sampler.id')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('d1_form', table => {
    table.dropForeign('id')
  })
  await knex.schema.dropTableIfExists('d2_form')
}
