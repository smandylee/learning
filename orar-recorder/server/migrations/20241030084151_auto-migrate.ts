import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('question')
  await knex.schema.dropTableIfExists('option')
  await knex.schema.dropTableIfExists('answer')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('question'))) {
    await knex.schema.createTable('question', table => {
      table.increments('id')
      table.integer('survey_id').unsigned().nullable().references('survey.survey_id')
      table.text('content').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('option'))) {
    await knex.schema.createTable('option', table => {
      table.increments('option_id')
      table.integer('question_id').unsigned().nullable().references('question.id')
      table.text('choice').nullable()
      table.integer('sequence_id').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('answer'))) {
    await knex.schema.createTable('answer', table => {
      table.integer('user_id').unsigned().notNullable().references('sampler.id')
      table.integer('response_id').unsigned().notNullable().references('response.response_id')
      table.integer('question_id').unsigned().notNullable().references('question.id')
      table.integer('option_id').unsigned().notNullable().references('option.option_id')
      table.timestamps(false, true)
    })
  }
}
