import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('action'))) {
    await knex.schema.createTable('action', table => {
      table.increments('id')
      table.text('name').nullable()
      table.text('desc').nullable()
      table.boolean('is_oral_motor').nullable()
      table.boolean('is_tongue').nullable()
      table.boolean('is_speech').nullable()
      table.boolean('is_diagnosis').nullable()
      table.boolean('is_training').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('action')
}
