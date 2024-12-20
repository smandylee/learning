import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('image', table => {
    table.renameColumn('filename', 'path')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('image', table => {
    table.renameColumn('path', 'filename')
  })
}
