import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.renameTable('answer', 'question_response')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.renameTable('question_response', 'answer')
}
