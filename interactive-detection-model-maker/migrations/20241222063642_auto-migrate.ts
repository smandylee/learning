import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('image_annotation'))) {
    await knex.schema.createTable('image_annotation', table => {
      table.increments('id')
      table.integer('image_id').unsigned().notNullable().references('image.id')
      table.text('class_name').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('image_annotation')
}
