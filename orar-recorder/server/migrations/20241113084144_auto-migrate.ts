import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('s1_form', table => {
    table.foreign('id').references('sampler.id')
  })
  await knex.schema.alterTable('s2_form', table => {
    table.foreign('id').references('sampler.id')
  })
  await knex.schema.alterTable('s3_form', table => {
    table.foreign('id').references('sampler.id')
  })

  if (!(await knex.schema.hasTable('eat10_question'))) {
    await knex.schema.createTable('eat10_question', table => {
      table.increments('id')
      table.text('question').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('eat10_response'))) {
    await knex.schema.createTable('eat10_response', table => {
      table.increments('id')
      table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
      table.integer('question_id').unsigned().notNullable().references('eat10_question.id')
      table.enum('severity', ['0', '1', '2', '3', '4']).notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('eat10_response')
  await knex.schema.dropTableIfExists('eat10_question')
  await knex.schema.alterTable('s3_form', table => {
    table.dropForeign('id')
  })
  await knex.schema.alterTable('s2_form', table => {
    table.dropForeign('id')
  })
  await knex.schema.alterTable('s1_form', table => {
    table.dropForeign('id')
  })
}
