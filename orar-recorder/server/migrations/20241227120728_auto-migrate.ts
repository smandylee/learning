import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('word', table => {
    table.renameColumn('word', 'content')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('word', table => {
    table.renameColumn('content', 'word')
  })
}
