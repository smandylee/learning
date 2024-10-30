import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('question'))) {
    await knex.schema.createTable('question', table => {
      table.increments('id')
      table.text('content').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('option'))) {
    await knex.schema.createTable('option', table => {
      table.increments('id')
      table.integer('question_id').unsigned().notNullable().references('question.id')
      table.integer('sequence').notNullable()
      table.text('choice').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('answer'))) {
    await knex.schema.createTable('answer', table => {
      table.increments('id')
      table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
      table.integer('question_id').unsigned().notNullable().references('question.id')
      table.integer('option_id').unsigned().notNullable().references('option.id')
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('answer')
  await knex.schema.dropTableIfExists('option')
  await knex.schema.dropTableIfExists('question')
}
