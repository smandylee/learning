import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('survey')
  await knex.raw('alter table `question` add column `survey_id` integer null references `survey`(`survey_id`)')
  await knex.raw('alter table `question` add column `content` text null')

  if (!(await knex.schema.hasTable('option'))) {
    await knex.schema.createTable('option', table => {
      table.increments('option_id')
      table.integer('question_id').unsigned().nullable().references('question.question_id')
      table.text('choice').nullable()
      table.integer('sequence_id').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('answer'))) {
    await knex.schema.createTable('answer', table => {
      table.integer('user_id').unsigned().notNullable().references('sampler.id')
      table.integer('response_id').unsigned().notNullable().references('response.response_id')
      table.integer('question_id').unsigned().notNullable().references('question.question_id')
      table.integer('option_id').unsigned().notNullable().references('option.option_id')
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('answer')
  await knex.schema.dropTableIfExists('option')
  await knex.raw('alter table `question` drop column `content`')
  await knex.raw('alter table `question` drop column `survey_id`')

  if (!(await knex.schema.hasTable('survey'))) {
    await knex.schema.createTable('survey', table => {
      table.increments('survey_id')
      table.text('title').notNullable()
      table.text('description').notNullable()
      table.boolean('is_active').notNullable()
      table.timestamps(false, true)
    })
  }
}
