import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('question', table => {
    table.renameColumn('question_id', 'id')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('question', table => {
    table.renameColumn('id', 'question_id')
  })
}
