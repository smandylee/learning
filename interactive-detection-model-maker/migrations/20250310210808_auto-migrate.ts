import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('video', table => {
    table.unique(['url'])
    table.unique(['original_path'])
    table.unique(['path'])
  })
  await knex.schema.alterTable('image', table => {
    table.unique(['path'])
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('image', table => {
    table.dropUnique(['path'])
  })
  await knex.schema.alterTable('video', table => {
    table.dropUnique(['path'])
    table.dropUnique(['original_path'])
    table.dropUnique(['url'])
  })
}
