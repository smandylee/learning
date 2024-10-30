import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.renameTable('option', 'question_option')
  await knex.schema.alterTable('answer', table => {
    table.dropForeign('option_id')
    table.foreign('option_id').references('question_option.id')
    table.renameColumn('option_id', 'question_option_id')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('answer', table => {
    table.renameColumn('question_option_id', 'option_id')
    table.dropForeign('option_id')
    table.foreign('option_id').references('option.id')
  })
  await knex.schema.renameTable('question_option', 'option')
}
