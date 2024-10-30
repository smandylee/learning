import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('survey'))) {
    await knex.schema.createTable('survey', table => {
      table.increments('survey_id')
      table.text('title').notNullable()
      table.text('description').notNullable()
      table.boolean('is_active').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('question'))) {
    await knex.schema.createTable('question', table => {
      table.increments('question_id')
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('question')
  await knex.schema.dropTableIfExists('survey')
}
