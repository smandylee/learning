import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('sample_confidence'))) {
    await knex.schema.createTable('sample_confidence', table => {
      table.increments('id')
      table.text('model_name').notNullable()
      table.integer('image_id').unsigned().notNullable().references('image.id')
      table.float('confidence').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('sample_confidence')
}
