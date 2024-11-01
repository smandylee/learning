import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('question_response')
  await knex.schema.dropTableIfExists('question_option')
  await knex.schema.dropTableIfExists('question')

  if (!(await knex.schema.hasTable('ohip14_question'))) {
    await knex.schema.createTable('ohip14_question', table => {
      table.increments('id')
      table.text('question').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('ohip14_response'))) {
    await knex.schema.createTable('ohip14_response', table => {
      table.increments('id')
      table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
      table.integer('question_id').unsigned().notNullable().references('ohip14_question.id')
      table.enum('frequency', ['0', '1', '2', '3', '4']).notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('ohip14_response')
  await knex.schema.dropTableIfExists('ohip14_question')

  if (!(await knex.schema.hasTable('question'))) {
    await knex.schema.createTable('question', table => {
      table.increments('id')
      table.text('content').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('question_option'))) {
    await knex.schema.createTable('question_option', table => {
      table.increments('id')
      table.integer('question_id').unsigned().notNullable().references('question.id')
      table.integer('sequence').notNullable()
      table.text('choice').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('question_response'))) {
    await knex.schema.createTable('question_response', table => {
      table.increments('id')
      table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
      table.integer('question_id').unsigned().notNullable().references('question.id')
      table.integer('question_option_id').unsigned().notNullable().references('question_option.id')
      table.timestamps(false, true)
    })
  }
}
