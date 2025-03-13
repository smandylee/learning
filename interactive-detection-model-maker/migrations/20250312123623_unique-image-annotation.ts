import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('image_annotation', table => {
    table.unique(['image_id', 'class_name'])
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('image_annotation', table => {
    table.dropUnique(['image_id', 'class_name'])
  })
}
